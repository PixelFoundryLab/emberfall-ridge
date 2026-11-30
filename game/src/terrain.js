// Blackpine Ridge itself: where the pines, rocks, berry thickets, creek and the
// old ranger outpost sit. One seeded layout, so the gathering loop is a real
// route — pine grove south-west, creek stones east, berry thicket north, outpost
// north-east — and every game starts on the same ground.

import { WORLD } from './config.js';
import { randomInt } from './random.js';

const CAMP = { x: 1300, y: 900 };
const OUTPOST = { x: 2080, y: 420 };
const GROVE = { x: 620, y: 1240 };
const THICKET = { x: 1250, y: 320 };
const CREEK_X = 1850;

function scatter(random, count, area, minGap, others) {
  const placed = [];
  let guard = 0;
  while (placed.length < count && guard < count * 40) {
    guard += 1;
    const x = area.x + random() * area.w;
    const y = area.y + random() * area.h;
    if (Math.hypot(x - CAMP.x, y - CAMP.y) < 150) continue;
    if (Math.hypot(x - OUTPOST.x, y - OUTPOST.y) < 110) continue;
    let ok = true;
    for (const other of others) {
      if (Math.hypot(x - other.x, y - other.y) < minGap) { ok = false; break; }
    }
    if (!ok) continue;
    for (const p of placed) {
      if (Math.hypot(x - p.x, y - p.y) < minGap) { ok = false; break; }
    }
    if (ok) placed.push({ x, y });
  }
  return placed;
}

/** Build the valley from a seed: nodes, creek, outpost, drifts and start camp. */
export function generateTerrain(random) {
  const pines = [];
  // The dense grove south-west: the wood stop on the route.
  for (const p of scatter(random, 34, { x: 300, y: 950, w: 640, h: 560 }, 62, [])) {
    pines.push({ x: p.x, y: p.y, size: 0.8 + random() * 0.55, hp: 3, maxHp: 3, sway: random() * Math.PI * 2 });
  }
  // Scattered pines everywhere else, plus the treeline ring near the edges.
  for (const p of scatter(random, 46, { x: 90, y: 90, w: WORLD.width - 180, h: WORLD.height - 180 }, 110, pines)) {
    pines.push({ x: p.x, y: p.y, size: 0.8 + random() * 0.55, hp: 3, maxHp: 3, sway: random() * Math.PI * 2 });
  }
  for (let i = 0; i < 40; i += 1) {
    const edge = i % 4;
    const t = random();
    let x = 0;
    let y = 0;
    if (edge === 0) { x = 40 + t * (WORLD.width - 80); y = 36 + random() * 40; }
    else if (edge === 1) { x = 40 + t * (WORLD.width - 80); y = WORLD.height - 36 - random() * 40; }
    else if (edge === 2) { x = 36 + random() * 40; y = 40 + t * (WORLD.height - 80); }
    else { x = WORLD.width - 36 - random() * 40; y = 40 + t * (WORLD.height - 80); }
    pines.push({ x, y, size: 0.9 + random() * 0.5, hp: 3, maxHp: 3, sway: random() * Math.PI * 2 });
  }

  const rocks = [];
  // Creek stones east: the stone stop on the route.
  for (const p of scatter(random, 12, { x: CREEK_X - 140, y: 500, w: 280, h: 900 }, 58, [])) {
    rocks.push({ x: p.x, y: p.y, size: 0.9 + random() * 0.5, hp: 2, maxHp: 2 });
  }
  for (const p of scatter(random, 14, { x: 120, y: 120, w: WORLD.width - 240, h: WORLD.height - 240 }, 130, rocks)) {
    rocks.push({ x: p.x, y: p.y, size: 0.8 + random() * 0.6, hp: 2, maxHp: 2 });
  }

  const bushes = [];
  // Berry thicket north: the food stop on the route.
  for (const p of scatter(random, 10, { x: THICKET.x - 260, y: THICKET.y - 130, w: 520, h: 260 }, 56, [])) {
    bushes.push({ x: p.x, y: p.y, size: 0.9 + random() * 0.4, berries: 3, regrow: 0 });
  }
  for (const p of scatter(random, 8, { x: 120, y: 120, w: WORLD.width - 240, h: WORLD.height - 240 }, 160, bushes)) {
    bushes.push({ x: p.x, y: p.y, size: 0.9 + random() * 0.4, berries: 3, regrow: 0 });
  }

  // The creek: a winding band of water points running north to south, east side.
  const creek = [];
  for (let y = 60; y <= WORLD.height - 40; y += 46) {
    const x = CREEK_X + Math.sin(y * 0.0035) * 90 + Math.sin(y * 0.0011 + 2) * 40;
    creek.push({ x, y, r: 30 + Math.sin(y * 0.01) * 6 });
  }

  // Snow drifts: soft bumps the renderer shades, purely decorative.
  const drifts = [];
  for (let i = 0; i < 70; i += 1) {
    drifts.push({ x: 60 + random() * (WORLD.width - 120), y: 60 + random() * (WORLD.height - 120), r: 26 + random() * 70 });
  }

  return {
    camp: { ...CAMP },
    outpost: { ...OUTPOST },
    grove: { ...GROVE },
    thicket: { ...THICKET },
    pines,
    rocks,
    bushes,
    creek,
    drifts,
  };
}

/** The nearest gatherable node of any kind within reach of (x, y), or null. */
export function nearestGatherable(state, x, y, reach) {
  let best = null;
  let bestDist = reach;
  const consider = (list, kind) => {
    for (const node of list) {
      if (kind === 'bush' && node.berries <= 0) continue;
      if (node.hp !== undefined && node.hp <= 0) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind, node, dist: d };
      }
    }
  };
  consider(state.pines, 'pine');
  consider(state.rocks, 'rock');
  consider(state.bushes, 'bush');
  return best;
}

/** The nearest snare with a caught rabbit within reach, or null. */
export function nearestCaughtSnare(state, x, y, reach) {
  let best = null;
  let bestDist = reach;
  for (const snare of state.snares) {
    if (!snare.caught) continue;
    const d = Math.hypot(snare.x - x, snare.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = snare;
    }
  }
  return best;
}

/** Push a circle out of every tree and rock it overlaps; returns true if it hit anything. */
export function collideWithTerrain(state, body, radius) {
  let hit = false;
  const pushOut = (node, nodeRadius) => {
    const dx = body.x - node.x;
    const dy = body.y - node.y;
    const d = Math.hypot(dx, dy);
    const min = radius + nodeRadius;
    if (d > 0.01 && d < min) {
      body.x = node.x + (dx / d) * min;
      body.y = node.y + (dy / d) * min;
      hit = true;
    }
  };
  for (const pine of state.pines) {
    if (pine.hp > 0) pushOut(pine, 13 * pine.size);
  }
  for (const rock of state.rocks) {
    if (rock.hp > 0) pushOut(rock, 20 * rock.size);
  }
  // The outpost cabin is solid too.
  pushOut(state.outpost, 52);
  return hit;
}

/** Keep a point inside the valley, with a margin. */
export function clampToWorld(x, y, margin) {
  return {
    x: Math.max(margin, Math.min(WORLD.width - margin, x)),
    y: Math.max(margin, Math.min(WORLD.height - margin, y)),
  };
}

export function distanceToCreek(state, x, y) {
  let best = Infinity;
  for (const point of state.creek) {
    const d = Math.hypot(point.x - x, point.y - y) - point.r;
    if (d < best) best = d;
  }
  return best;
}
