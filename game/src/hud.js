// The HUD, drawn in the same wood-and-parchment art as the world: health,
// hunger and warmth bars, the day-night dial, the inventory, the objective
// line that always shows the next step of the route, the fire fuel meter, the
// craft bar and the craft panel. No emoji anywhere — every icon is drawn.

import { PALETTE, FONT_HUD, FONT_TITLE, RECIPES, RECIPE_ORDER, FIRE, NIGHTS_TO_SURVIVE } from './config.js';
import { dayLabel, phaseFraction, isNight } from './daynight.js';
import { canAfford } from './craft.js';
import { gatherTarget, GATHER_LABEL } from './gather.js';

/** The craft panel's on-screen geometry; world.js uses the same numbers for clicks.
 * It sits on the right so the ranger and the placement ghost stay visible in the middle. */
export const PANEL_GEOMETRY = { x: 680, y: 148, w: 560, rowH: 76, headerH: 64 };

/** The objective line: the next step of the gathering route, always visible. */
export function objectiveText(state) {
  const inv = state.inv;
  const night = isNight(state);
  if (!state.fire) {
    return `Before dark: build a campfire — wood ${inv.wood}/6 · stone ${inv.stone}/4`;
  }
  if (!state.shelter) {
    return `Build a lean-to shelter — wood ${inv.wood}/8 · heals at dawn`;
  }
  if (!state.player.hasTorch) {
    return `Craft a torch — wood ${inv.wood}/2 · hide ${inv.hide}/1 · wolves fear its flame`;
  }
  if (!state.player.hasSpear) {
    return `Craft a spear — wood ${inv.wood}/4 · stone ${inv.stone}/2 · fight back`;
  }
  if (night) {
    const fuel = state.fire ? Math.round(state.fire.fuel) : 0;
    return `Night ${state.day}/${NIGHTS_TO_SURVIVE} — stay in the firelight · fire fuel ${fuel}`;
  }
  if (state.day >= NIGHTS_TO_SURVIVE) {
    return `Day ${state.day} — the dawn patrol comes tomorrow. Hold on.`;
  }
  return `Day ${state.day} — gather, set snares, be ready by dusk`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(36, 28, 20, 0.88)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, color, label, value) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, fraction)) * (w - 4);
  if (fw > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, fw, h - 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT_HUD}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 8, y + h / 2 + 0.5);
}

function drawIcon(ctx, kind, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.roundRect(-size / 2, -size / 4, size, size / 2, 3);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(size / 2, 0, size / 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3a20';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(size / 2, 0, size / 5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'stone') {
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(-size / 2, size / 4);
    ctx.lineTo(-size / 4, -size / 3);
    ctx.lineTo(size / 4, -size / 3);
    ctx.lineTo(size / 2, size / 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(-size / 4, -size / 3);
    ctx.lineTo(0, -size / 3);
    ctx.lineTo(-size / 8, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berries') {
    ctx.fillStyle = PALETTE.berry;
    for (const [dx, dy] of [[-5, 3], [5, 3], [0, -5]]) {
      ctx.beginPath();
      ctx.arc(dx * (size / 18), dy * (size / 18), size / 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3d6b4a';
    ctx.fillRect(-1, -size / 2, 2, 6);
  } else if (kind === 'hide') {
    ctx.fillStyle = '#d9b380';
    ctx.beginPath();
    ctx.moveTo(-size / 2, -size / 4);
    ctx.quadraticCurveTo(0, -size / 2, size / 2, -size / 4);
    ctx.quadraticCurveTo(size / 3, size / 3, 0, size / 2);
    ctx.quadraticCurveTo(-size / 3, size / 3, -size / 2, -size / 4);
    ctx.fill();
    ctx.strokeStyle = '#a67c4e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (kind === 'meat') {
    ctx.fillStyle = '#d96a6a';
    ctx.beginPath();
    ctx.ellipse(0, 0, size / 2.4, size / 3.4, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2e8d5';
    ctx.beginPath();
    ctx.arc(size / 3, size / 3, size / 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDial(ctx, state, cx, cy, r) {
  ctx.fillStyle = 'rgba(36, 28, 20, 0.88)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // The phase arc: how far through this day or night we are.
  const frac = phaseFraction(state);
  const night = isNight(state);
  ctx.strokeStyle = night ? '#8fa0c8' : '#ffd76a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  // Sun or moon in the middle.
  if (night) {
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(cx - 3, cy, r - 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(36, 28, 20, 0.9)';
    ctx.beginPath();
    ctx.arc(cx + 2, cy - 3, r - 22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
      ctx.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
      ctx.stroke();
    }
  }
}

function drawCraftBar(ctx, state) {
  const slotW = 118;
  const slotH = 56;
  const gap = 8;
  const totalW = 5 * slotW + 4 * gap;
  const x0 = (1280 - totalW) / 2;
  const y0 = 720 - slotH - 12;
  for (let i = 0; i < 5; i += 1) {
    const id = RECIPE_ORDER[i];
    const recipe = RECIPES[id];
    const x = x0 + i * (slotW + gap);
    const afford = canAfford(state, id);
    const owned = (id === 'torch' && state.player.hasTorch) || (id === 'spear' && state.player.hasSpear) || (id === 'campfire' && state.fire && state.fire.lit);
    ctx.fillStyle = state.craftSel === i ? 'rgba(201, 168, 106, 0.35)' : 'rgba(36, 28, 20, 0.85)';
    ctx.strokeStyle = state.craftSel === i ? '#ffe9a8' : PALETTE.panelEdge;
    ctx.lineWidth = state.craftSel === i ? 3 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y0, slotW, slotH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = owned ? 0.45 : afford ? 1 : 0.68;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT_HUD}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${i + 1}  ${recipe.name}`, x + 8, y0 + 20);
    ctx.font = `12px ${FONT_HUD}`;
    ctx.fillStyle = PALETTE.textDim;
    const cost = Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(' + ');
    ctx.fillText(owned ? 'have it' : cost, x + 8, y0 + 40);
    ctx.globalAlpha = 1;
  }
}

function drawCraftPanel(ctx, state) {
  const g = PANEL_GEOMETRY;
  const panelH = g.headerH + 5 * g.rowH + 14;
  panel(ctx, g.x, g.y, g.w, panelH);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT_TITLE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Craft — what the ridge gives, the ridge keeps', g.x + 18, g.y + 28);
  ctx.font = `13px ${FONT_HUD}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Click a row or press its number. B closes.', g.x + 18, g.y + 50);
  for (let i = 0; i < 5; i += 1) {
    const id = RECIPE_ORDER[i];
    const recipe = RECIPES[id];
    const y = g.y + g.headerH + i * g.rowH;
    const afford = canAfford(state, id);
    const owned = (id === 'torch' && state.player.hasTorch) || (id === 'spear' && state.player.hasSpear) || (id === 'campfire' && state.fire && state.fire.lit);
    if (state.craftSel === i) {
      ctx.fillStyle = 'rgba(201, 168, 106, 0.22)';
      ctx.beginPath();
      ctx.roundRect(g.x + 8, y + 4, g.w - 16, g.rowH - 8, 8);
      ctx.fill();
    }
    ctx.globalAlpha = owned ? 0.5 : afford ? 1 : 0.6;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT_HUD}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${recipe.name}`, g.x + 18, y + 26);
    ctx.font = `13px ${FONT_HUD}`;
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(recipe.blurb, g.x + 18, y + 48);
    const cost = Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(' + ');
    ctx.textAlign = 'right';
    ctx.font = `bold 14px ${FONT_HUD}`;
    ctx.fillStyle = owned ? '#9db38a' : afford ? '#ffd76a' : '#d64545';
    ctx.fillText(owned ? 'have it' : cost, g.x + g.w - 18, y + 26);
    ctx.globalAlpha = 1;
  }
}

export function drawHud(ctx, state) {
  const p = state.player;
  // Top-left: the three bars that say whether Wren lives.
  panel(ctx, 16, 14, 300, 108);
  bar(ctx, 28, 26, 276, 22, p.health / 100, PALETTE.health, 'HEALTH', `${Math.ceil(p.health)}`);
  bar(ctx, 28, 56, 276, 22, p.hunger / 100, PALETTE.hunger, 'HUNGER', `${Math.ceil(p.hunger)}`);
  bar(ctx, 28, 86, 276, 22, p.warmth / 100, PALETTE.warmth, 'WARMTH', `${Math.ceil(p.warmth)}`);

  // Top-centre: the day-night dial and the objective line under it, on a backing
  // panel so the words read on bright snow as well as on night dark.
  drawDial(ctx, state, 640, 52, 40);
  panel(ctx, 400, 98, 480, 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT_HUD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(dayLabel(state), 640, 116);
  ctx.font = `bold 15px ${FONT_HUD}`;
  ctx.fillStyle = PALETTE.objective;
  ctx.fillText(objectiveText(state), 640, 140);

  // Top-right: the pack.
  panel(ctx, 960, 14, 304, 108);
  const items = [
    ['wood', 'Wood', state.inv.wood],
    ['stone', 'Stone', state.inv.stone],
    ['berries', 'Berries', state.inv.berries],
    ['hide', 'Hide', state.inv.hide],
    ['meat', 'Meat', state.inv.meat],
  ];
  items.forEach(([kind, label, count], i) => {
    const x = 972 + (i % 3) * 96;
    const y = 30 + Math.floor(i / 3) * 44;
    drawIcon(ctx, kind, x + 12, y + 10, 18);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT_HUD}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${label} ${count}`, x + 26, y + 11);
  });

  // Fire fuel, when a campfire exists.
  if (state.fire) {
    panel(ctx, 16, 134, 220, 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT_HUD}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(state.fire.lit ? 'FIRE FUEL  (F feeds wood)' : 'FIRE OUT — press F with wood', 28, 152);
    bar(ctx, 28, 158, 196, 12, state.fire.fuel / FIRE.fuelMax, PALETTE.fireGlow, '', '');
  }

  // The gather prompt, above the craft bar.
  const target = gatherTarget(state);
  let prompt = '';
  if (target) prompt = `E — ${GATHER_LABEL[target.kind]}`;
  else if (state.fire && Math.hypot(p.x - state.fire.x, p.y - state.fire.y) < 110) prompt = 'F — Feed the fire with wood';
  else if (!state.fire) prompt = 'Gather wood and stone — then press 1 to build a campfire';
  if (prompt) {
    ctx.font = `bold 15px ${FONT_HUD}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(36, 28, 20, 0.8)';
    const w = ctx.measureText(prompt).width + 28;
    ctx.beginPath();
    ctx.roundRect(640 - w / 2, 606, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(prompt, 640, 627);
  }

  drawCraftBar(ctx, state);
  if (state.craftOpen) drawCraftPanel(ctx, state);

  // Banner: nightfall, dawn, survival.
  if (state.banner) {
    const alpha = Math.min(1, state.banner.t);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(20, 14, 10, 0.72)';
    ctx.fillRect(0, 168, 1280, state.banner.sub ? 84 : 56);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold 34px ${FONT_TITLE}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, 640, 204);
    if (state.banner.sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `17px ${FONT_HUD}`;
      ctx.fillText(state.banner.sub, 640, 234);
    }
    ctx.globalAlpha = 1;
  }

  // Toast message.
  if (state.message) {
    ctx.globalAlpha = Math.min(1, state.message.t);
    ctx.font = `15px ${FONT_HUD}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(state.message.text, 640, 268);
    ctx.globalAlpha = 1;
  }

  // Controls hint, bottom-left, on its own dark pill so it reads on snow too.
  ctx.font = `12px ${FONT_HUD}`;
  const hint = 'WASD move · E gather · Space attack · Q eat · F fire · B craft · P pause';
  const hintW = ctx.measureText(hint).width + 20;
  ctx.fillStyle = 'rgba(36, 28, 20, 0.7)';
  ctx.beginPath();
  ctx.roundRect(12, 624, hintW, 22, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(242, 232, 213, 0.9)';
  ctx.textAlign = 'left';
  ctx.fillText(hint, 22, 640);
}
