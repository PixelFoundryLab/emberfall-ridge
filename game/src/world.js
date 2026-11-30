// The world: one state object, one fixed step. The step advances the clock,
// burns the fire, moves the ranger, the wolves and the rabbits, and turns the
// player's presses into gathering, crafting, eating and fighting.

import { STEP, DAY_LEN, NIGHT_LEN, NIGHTS_TO_SURVIVE, VIEW, WORLD, PLAYER, FIRE, SCORE } from './config.js';
import { generateTerrain } from './terrain.js';
import { advanceClock, updateWeather, isNight } from './daynight.js';
import { createPlayer, movePlayer, updateNeeds, eatFood, isInFirelight } from './player.js';
import { gatherHit, gatherTarget, updateBushes, updateFloats, addFloat } from './gather.js';
import { craft, feedFire, burnFire, recipeList } from './craft.js';
import { spawnWolves, updateWolves, attackWolves } from './wolves.js';
import { spawnRabbits, updateRabbits, checkSnares } from './wildlife.js';
import { PANEL_GEOMETRY } from './hud.js';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const EVENT_NIGHTFALL = 4;
export const EVENT_DAWN = 8;
export const EVENT_HURT = 16;
export const EVENT_CRAFT = 32;
export const EVENT_GATHER = 64;

export const ACTION = {
  CONFIRM: 1,
  PAUSE: 2,
  ATTACK: 4,
  INTERACT: 8,
  EAT: 16,
  FUEL: 32,
  CRAFT_PANEL: 64,
  CRAFT_1: 128,
  CRAFT_2: 256,
  CRAFT_3: 512,
  CRAFT_4: 1024,
  CRAFT_5: 2048,
};

/** A fresh valley, a fresh ranger, a fresh five nights. */
export function createWorld(random) {
  const terrain = generateTerrain(random);
  const state = {
    random,
    seed: 0,
    time: 0,
    day: 1,
    phase: 'day',
    phaseT: 0,
    player: createPlayer(terrain.camp.x, terrain.camp.y - 40),
    inv: { wood: 0, stone: 0, berries: 0, hide: 0, meat: 0 },
    fire: null,
    shelter: null,
    snares: [],
    wolves: [],
    rabbits: [],
    pines: terrain.pines,
    rocks: terrain.rocks,
    bushes: terrain.bushes,
    creek: terrain.creek,
    drifts: terrain.drifts,
    outpost: terrain.outpost,
    camp: terrain.camp,
    grove: terrain.grove,
    thicket: terrain.thicket,
    snow: [],
    embers: [],
    floats: [],
    banner: null,
    message: null,
    craftOpen: false,
    craftSel: 0,
    kills: 0,
    nightsSurvived: 0,
    over: false,
    won: false,
    lastHurtBy: null,
    weather: { wind: 0, gust: 0, intensity: 0.4 },
    camera: { x: 0, y: 0 },
    cameraLeft: 0,
    cameraRight: VIEW.width,
    cameraTop: 0,
    cameraBottom: VIEW.height,
    gatherHeldT: 0,
    crackleT: 0,
  };
  spawnRabbits(state, random, 7);
  for (let i = 0; i < 150; i += 1) {
    state.snow.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      speed: 34 + random() * 46,
      size: 1 + random() * 2.2,
      phase: random() * Math.PI * 2,
    });
  }
  return {
    state,
    random,
    reset() {
      const fresh = createWorld(random);
      Object.keys(state).forEach((key) => delete state[key]);
      Object.assign(state, fresh.state);
    },
    step,
    stepDemo,
  };

  function step(dt, input, actions) {
    return stepWorld(state, dt, input, actions);
  }

  function stepDemo(dt) {
    // The title screen's living backdrop: snow, rabbits, a day that never ends.
    state.time += dt;
    updateWeather(state, dt, random);
    updateRabbits(state, dt, random);
    updateFloats(state, dt);
    updateCamera(state);
    if (state.fire) burnFire(state, dt);
    return 0;
  }
}

/** The ranger's score: nights held, wolves driven off, stores banked. */
export function scoreOf(state) {
  const banked = state.inv.wood + state.inv.stone + state.inv.berries + state.inv.hide + state.inv.meat;
  return state.nightsSurvived * SCORE.night + state.kills * SCORE.kill + banked * SCORE.resource;
}

function setBanner(state, text, sub, seconds) {
  state.banner = { text, sub: sub || '', t: seconds };
}

function setMessage(state, text) {
  state.message = { text, t: 2.4 };
}

function updateCamera(state) {
  const p = state.player;
  const cx = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
  const cy = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
  state.camera.x = cx;
  state.camera.y = cy;
  state.cameraLeft = cx - 40;
  state.cameraRight = cx + VIEW.width + 40;
  state.cameraTop = cy - 40;
  state.cameraBottom = cy + VIEW.height + 40;
}

function spawnEmbers(state, dt) {
  if (!state.fire || !state.fire.lit) return;
  if (Math.random() < dt * 22) {
    state.embers.push({
      x: state.fire.x + (Math.random() - 0.5) * 22,
      y: state.fire.y - 6,
      vy: -(26 + Math.random() * 30),
      vx: (Math.random() - 0.5) * 14,
      t: 0,
      life: 0.8 + Math.random() * 0.9,
    });
  }
  for (const e of state.embers) {
    e.t += dt;
    e.x += e.vx * dt + state.weather.wind * 6 * dt;
    e.y += e.vy * dt;
  }
  state.embers = state.embers.filter((e) => e.t < e.life);
}

function onNightfall(state) {
  const count = spawnWolves(state, state.random);
  setBanner(state, `NIGHT ${state.day} — THE WOLVES ARE COMING`, `${count} shapes in the treeline. Hold the fire.`, 4);
  return EVENT_NIGHTFALL;
}

function onDawn(state) {
  state.nightsSurvived += 1;
  let sub = '';
  if (state.shelter) {
    state.player.health = Math.min(100, state.player.health + 25);
    sub = 'The lean-to kept you warm. +25 health. ';
  }
  if (state.day > NIGHTS_TO_SURVIVE) {
    state.won = true;
    state.over = true;
    setBanner(state, 'DAWN OF DAY 6 — THE PATROL ARRIVES', 'Five nights held. Blackpine Ridge is yours.', 6);
    return EVENT_DAWN | EVENT_WIN;
  }
  setBanner(state, `NIGHT ${state.day - 1} SURVIVED`, `${sub}Day ${state.day} — gather before dark.`, 4);
  return EVENT_DAWN;
}

function handleCraftAction(state, id) {
  const result = craft(state, id);
  if (result === 'crafted') return EVENT_CRAFT;
  if (result === 'too-poor') setMessage(state, 'Not enough to craft that — gather more.');
  else if (result === 'no-room') setMessage(state, 'No room to build here — step aside.');
  else if (result === 'already') setMessage(state, 'Already have that.');
  return 0;
}

function stepWorld(state, dt, input, actions) {
  let events = 0;
  const p = state.player;
  if (state.over) {
    updateWeather(state, dt, state.random);
    updateFloats(state, dt);
    updateCamera(state);
    if (state.banner) state.banner.t -= dt;
    return 0;
  }

  // One-shot presses are taken once per frame by the caller and handed in, so a
  // press is never lost and never counted twice.
  const actionsTaken = actions === undefined ? (input ? input.takeActions() : 0) : actions;

  // The clock: nightfall brings wolves, dawn brings the count.
  const clockEvent = advanceClock(state, dt);
  if (clockEvent === 'nightfall') events |= onNightfall(state);
  else if (clockEvent === 'dawn') events |= onDawn(state);
  if (state.over) return events;

  // The craft panel: B toggles, 1-5 craft, number keys also pick a slot.
  const recipes = recipeList();
  if (actionsTaken & ACTION.CRAFT_PANEL) {
    state.craftOpen = !state.craftOpen;
  }
  const craftBits = [ACTION.CRAFT_1, ACTION.CRAFT_2, ACTION.CRAFT_3, ACTION.CRAFT_4, ACTION.CRAFT_5];
  for (let i = 0; i < craftBits.length; i += 1) {
    if (actionsTaken & craftBits[i]) {
      state.craftSel = i;
      state.craftOpen = true;
      events |= handleCraftAction(state, recipes[i].id);
    }
  }

  // Movement and the mouse aim.
  if (input) {
    const move = input.move();
    movePlayer(state, move, dt);
    const mouse = input.mouse();
    if (mouse.clicked) {
      const worldX = state.camera.x + (mouse.x / 1280) * VIEW.width;
      const worldY = state.camera.y + (mouse.y / 720) * VIEW.height;
      // A click on the craft panel crafts; anywhere else, aim and swing.
      const panelHit = state.craftOpen ? panelClickRecipe(state, mouse.x, mouse.y) : -1;
      if (panelHit >= 0) {
        state.craftSel = panelHit;
        events |= handleCraftAction(state, recipes[panelHit].id);
      } else {
        aimAtPlayer(state, worldX, worldY);
        if (p.attackCooldown <= 0) {
          p.attackT = PLAYER.attackDuration;
          p.attackCooldown = PLAYER.attackCooldown;
          const hit = attackWolves(state);
          if (hit.length > 0) events |= EVENT_HURT;
        }
      }
      input.clearClick();
    }
  }

  // Attack with Space.
  if ((actionsTaken & ACTION.ATTACK) && p.attackCooldown <= 0 && !p.dead) {
    p.attackT = PLAYER.attackDuration;
    p.attackCooldown = PLAYER.attackCooldown;
    const hit = attackWolves(state);
    if (hit.length > 0) events |= EVENT_HURT;
  }

  // Gathering: one swing on the press, then a steady rhythm while E is held.
  if (actionsTaken & ACTION.INTERACT) {
    const result = gatherHit(state);
    if (result) events |= EVENT_GATHER;
    state.gatherHeldT = 0;
  }
  if (input && input.interactHeld() && !p.dead) {
    state.gatherHeldT += dt;
    if (state.gatherHeldT >= PLAYER.gatherInterval) {
      state.gatherHeldT = 0;
      const result = gatherHit(state);
      if (result) events |= EVENT_GATHER;
    }
  }

  // Eat and feed the fire.
  if (actionsTaken & ACTION.EAT) {
    const eaten = eatFood(state);
    if (eaten) {
      addFloat(state, p.x, p.y - 34, eaten === 'berries' ? 'Ate berries' : 'Ate meat', '#ffd76a');
    } else {
      setMessage(state, 'Nothing to eat — pick berries or snare a rabbit.');
    }
  }
  if (actionsTaken & ACTION.FUEL) {
    const result = feedFire(state);
    if (result === 'fed' || result === 'relit') events |= EVENT_CRAFT;
    else if (result === 'too-poor') setMessage(state, 'Need wood for the fire.');
    else if (result === 'too-far') setMessage(state, 'Stand closer to the fire.');
    else if (result === 'no-fire') setMessage(state, 'No campfire yet — craft one with 1.');
  }

  // The living world.
  burnFire(state, dt);
  updateBushes(state, dt);
  updateRabbits(state, dt, state.random);
  checkSnares(state);
  updateWolves(state, dt, state.random);
  updateNeeds(state, dt);
  updateWeather(state, dt, state.random);
  updateFloats(state, dt);
  spawnEmbers(state, dt);
  updateCamera(state);
  if (state.banner) state.banner.t -= dt;
  if (state.message) {
    state.message.t -= dt;
    if (state.message.t <= 0) state.message = null;
  }
  if (state.banner && state.banner.t <= 0) state.banner = null;

  if (p.dead) {
    state.over = true;
    state.won = false;
    events |= EVENT_OVER;
  }
  return events;
}

/** Aim the ranger at a world point (mouse click). */
function aimAtPlayer(state, worldX, worldY) {
  const p = state.player;
  const dx = worldX - p.x;
  const dy = worldY - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    p.facingX = dx / d;
    p.facingY = dy / d;
  }
}

/**
 * Which craft-panel row a screen click lands on, or -1. The panel is drawn by
 * hud.js; its rows are laid out from the same numbers here so clicks line up.
 */
export function panelClickRecipe(state, screenX, screenY) {
  const panel = PANEL_GEOMETRY;
  if (screenX < panel.x || screenX > panel.x + panel.w) return -1;
  if (screenY < panel.y + panel.headerH) return -1;
  const row = Math.floor((screenY - panel.y - panel.headerH) / panel.rowH);
  if (row < 0 || row >= 5) return -1;
  if (screenY > panel.y + panel.headerH + 5 * panel.rowH) return -1;
  return row;
}

export { isNight };
