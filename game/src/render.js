// The renderer: everything the eye sees, drawn as vector shapes on one canvas
// — snow, pines with snow caps, the creek, the outpost, the fire's glow, the
// wolves' silhouettes, the ranger. Light is a palette that slides with the
// day-night cycle; darkness is an overlay the firelight cuts through.

import { VIEW, WORLD, PALETTE, FONT_TITLE, FONT_HUD, FIRE } from './config.js';
import { lightLevel, phaseName } from './daynight.js';
import { drawHud } from './hud.js';
import { placementSpot } from './craft.js';
import { scoreOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))}, ${Math.round(lerp(ca[1], cb[1], t))}, ${Math.round(lerp(ca[2], cb[2], t))})`;
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20, 26, 40, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPine(ctx, pine, light, time) {
  const { x, y, size } = pine;
  const sway = Math.sin(time * 0.7 + pine.sway) * 2 * size;
  const h = 86 * size;
  const w = 52 * size;
  shadow(ctx, x, y + 6, 20 * size, 6 * size);
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(x - 4 * size, y - 14 * size, 8 * size, 16 * size);
  const green = mixColor(PALETTE.pineDark, PALETTE.pine, Math.min(1, light + 0.15));
  for (let i = 0; i < 3; i += 1) {
    const ty = y - 12 * size - i * h * 0.26;
    const tw = w * (1 - i * 0.26);
    const th = h * 0.42;
    ctx.fillStyle = green;
    ctx.beginPath();
    ctx.moveTo(x + sway * (i + 1) * 0.3, ty - th);
    ctx.lineTo(x + sway * (i + 1) * 0.3 - tw / 2, ty);
    ctx.lineTo(x + sway * (i + 1) * 0.3 + tw / 2, ty);
    ctx.closePath();
    ctx.fill();
    // Snow sitting on the boughs.
    ctx.fillStyle = mixColor('#c8d4e2', PALETTE.pineSnow, light);
    ctx.beginPath();
    ctx.moveTo(x + sway * (i + 1) * 0.3, ty - th);
    ctx.lineTo(x + sway * (i + 1) * 0.3 - tw / 4, ty - th * 0.42);
    ctx.lineTo(x + sway * (i + 1) * 0.3 + tw / 4, ty - th * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  if (pine.hp < pine.maxHp) {
    // A half-cut pine leans and shows its wound.
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(x, y - 10 * size, 5 * size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, rock, light) {
  const { x, y, size } = rock;
  shadow(ctx, x, y + 8 * size, 22 * size, 7 * size);
  ctx.fillStyle = mixColor(PALETTE.rockDark, PALETTE.rock, light);
  ctx.beginPath();
  ctx.moveTo(x - 22 * size, y + 8 * size);
  ctx.lineTo(x - 12 * size, y - 14 * size);
  ctx.lineTo(x + 10 * size, y - 16 * size);
  ctx.lineTo(x + 22 * size, y + 8 * size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(x - 12 * size, y - 14 * size);
  ctx.lineTo(x + 2 * size, y - 15 * size);
  ctx.lineTo(x - 2 * size, y - 2 * size);
  ctx.closePath();
  ctx.fill();
  if (rock.hp < rock.maxHp) {
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.arc(x + 6 * size, y - 4 * size, 4 * size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBush(ctx, bush, light) {
  const { x, y, size } = bush;
  shadow(ctx, x, y + 6, 18 * size, 5 * size);
  ctx.fillStyle = mixColor('#2c4f38', PALETTE.bush, light);
  ctx.beginPath();
  ctx.arc(x - 10 * size, y - 4 * size, 12 * size, 0, Math.PI * 2);
  ctx.arc(x + 10 * size, y - 4 * size, 12 * size, 0, Math.PI * 2);
  ctx.arc(x, y - 12 * size, 13 * size, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 11 * size, y - 8 * size + Math.sin(a) * 6 * size, 3.4 * size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x - 8 * size, y - 14 * size, 1.4 * size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOutpost(ctx, outpost, light) {
  const { x, y } = outpost;
  shadow(ctx, x, y + 26, 64, 12);
  // Log cabin walls.
  ctx.fillStyle = mixColor('#5a4028', '#7a5230', light);
  ctx.fillRect(x - 52, y - 34, 104, 60);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - 52, y - 20 + i * 15);
    ctx.lineTo(x + 52, y - 20 + i * 15);
    ctx.stroke();
  }
  // Snow roof.
  ctx.fillStyle = mixColor('#aab8c8', '#eef4fa', light);
  ctx.beginPath();
  ctx.moveTo(x - 64, y - 30);
  ctx.lineTo(x, y - 62);
  ctx.lineTo(x + 64, y - 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mixColor('#3a2c1c', '#4a3423', light);
  ctx.beginPath();
  ctx.moveTo(x - 58, y - 32);
  ctx.lineTo(x, y - 58);
  ctx.lineTo(x + 58, y - 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mixColor('#aab8c8', '#eef4fa', light);
  ctx.beginPath();
  ctx.moveTo(x - 60, y - 31);
  ctx.lineTo(x, y - 60);
  ctx.lineTo(x + 60, y - 31);
  ctx.lineTo(x + 52, y - 26);
  ctx.lineTo(x, y - 50);
  ctx.lineTo(x - 52, y - 26);
  ctx.closePath();
  ctx.fill();
  // Warm window and door.
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(x - 36, y - 18, 20, 18);
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(x + 12, y - 14, 20, 40);
  // A chimney with a lazy smoke curl.
  ctx.fillStyle = mixColor('#4a4a52', '#6b6b74', light);
  ctx.fillRect(x + 30, y - 62, 12, 26);
  ctx.fillStyle = 'rgba(230, 236, 244, 0.5)';
  ctx.beginPath();
  ctx.arc(x + 36, y - 74, 7, 0, Math.PI * 2);
  ctx.arc(x + 42, y - 88, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawShelter(ctx, shelter, light) {
  const { x, y } = shelter;
  shadow(ctx, x, y + 10, 46, 9);
  ctx.fillStyle = mixColor('#5a4028', '#7a5230', light);
  ctx.beginPath();
  ctx.moveTo(x - 44, y + 8);
  ctx.lineTo(x + 44, y + 8);
  ctx.lineTo(x + 30, y - 34);
  ctx.lineTo(x - 30, y - 34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 16, y + 8);
    ctx.lineTo(x + i * 11, y - 34);
    ctx.stroke();
  }
  ctx.fillStyle = mixColor('#aab8c8', '#eef4fa', light);
  ctx.beginPath();
  ctx.moveTo(x - 30, y - 34);
  ctx.lineTo(x + 30, y - 34);
  ctx.lineTo(x + 22, y - 26);
  ctx.lineTo(x - 22, y - 26);
  ctx.closePath();
  ctx.fill();
  // A bedroll inside.
  ctx.fillStyle = '#8a3b2e';
  ctx.beginPath();
  ctx.roundRect(x - 20, y - 2, 40, 10, 4);
  ctx.fill();
}

function drawFire(ctx, fire, time, light) {
  const { x, y } = fire;
  if (!fire.lit) {
    // Cold stones and dead logs: the fire went out.
    ctx.fillStyle = '#6b7480';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(x - 16, y - 4, 32, 5);
    return;
  }
  shadow(ctx, x, y + 12, 26, 7);
  ctx.fillStyle = '#6b7480';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 13, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#4a3423';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 2);
  ctx.lineTo(x + 14, y + 4);
  ctx.moveTo(x + 14, y - 2);
  ctx.lineTo(x - 14, y + 4);
  ctx.stroke();
  // Three layered flames, flickering.
  const flick = Math.sin(time * 13) * 2 + Math.sin(time * 23 + 1.7) * 1.4;
  const flames = [
    { w: 26, h: 44, color: 'rgba(255, 122, 26, 0.9)' },
    { w: 18, h: 32, color: 'rgba(255, 166, 48, 0.95)' },
    { w: 10, h: 20, color: PALETTE.flameCore },
  ];
  for (const flame of flames) {
    ctx.fillStyle = flame.color;
    ctx.beginPath();
    ctx.moveTo(x, y - flame.h - flick);
    ctx.quadraticCurveTo(x + flame.w / 2, y - flame.h * 0.4, x + flame.w * 0.32, y + 2);
    ctx.quadraticCurveTo(x, y + 7, x - flame.w * 0.32, y + 2);
    ctx.quadraticCurveTo(x - flame.w / 2, y - flame.h * 0.4, x, y - flame.h - flick);
    ctx.fill();
  }
}

function drawSnare(ctx, snare) {
  const { x, y } = snare;
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 12, y);
  ctx.lineTo(x + 22, y - 8);
  ctx.stroke();
  if (snare.caught) {
    // A rabbit, caught: pale shape in the loop, struggling still.
    ctx.fillStyle = PALETTE.rabbit;
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 12, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - 8, y - 14, 3, 8, -0.4, 0, Math.PI * 2);
    ctx.ellipse(x - 2, y - 15, 3, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRabbit(ctx, rabbit, light) {
  const hop = Math.abs(Math.sin(rabbit.hopPhase)) * 5;
  const { x, y } = rabbit;
  shadow(ctx, x, y + 4, 10, 3);
  ctx.fillStyle = mixColor('#b9b2a2', PALETTE.rabbit, light);
  ctx.beginPath();
  ctx.ellipse(x, y - 6 - hop, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 14 - hop, 2.6, 7, -0.35, 0, Math.PI * 2);
  ctx.ellipse(x - 3, y - 15 - hop, 2.6, 7, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.arc(x + 8, y - 8 - hop, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawWolf(ctx, wolf, light, time) {
  const { x, y } = wolf;
  const size = (wolf.alpha ? 1.35 : 1) * 1.25;
  const trot = Math.sin(time * 9 + wolf.stepPhase) * 3;
  const body = wolf.alpha ? PALETTE.wolfAlpha : mixColor(PALETTE.wolfDark, PALETTE.wolf, light);
  shadow(ctx, x, y + 8 * size, 20 * size, 6 * size);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wolf.angle);
  // Tail.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-20 * size, 0);
  ctx.quadraticCurveTo(-34 * size, -6 * size, -30 * size, 4 * size);
  ctx.quadraticCurveTo(-22 * size, 6 * size, -18 * size, 2);
  ctx.fill();
  // Legs, trotting.
  ctx.strokeStyle = body;
  ctx.lineWidth = 4 * size;
  for (const [lx, phase] of [[10, 0], [-2, 1], [2, 0], [-10, 1]]) {
    const swing = Math.sin(time * 9 + wolf.stepPhase + phase * Math.PI) * 4;
    ctx.beginPath();
    ctx.moveTo(lx * size, 4 * size);
    ctx.lineTo((lx + swing) * size, 12 * size);
    ctx.stroke();
  }
  // Body and haunches.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 22 * size, 10 * size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-12 * size, -2 * size, 11 * size, 9 * size, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout.
  ctx.beginPath();
  ctx.arc(20 * size, -2 * size, 9 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16 * size, -9 * size);
  ctx.lineTo(19 * size, -17 * size);
  ctx.lineTo(23 * size, -9 * size);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(22 * size, -10 * size);
  ctx.lineTo(26 * size, -17 * size);
  ctx.lineTo(29 * size, -9 * size);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(28 * size, 0, 7 * size, 5 * size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.arc(34 * size, -1 * size, 2.2 * size, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: they glow in the dark.
  ctx.fillStyle = light < 0.45 ? '#ffd76a' : '#2a2118';
  ctx.beginPath();
  ctx.arc(21 * size, -5 * size, 1.8 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 18 * size, y - 26 * size, 36 * size, 5);
    ctx.fillStyle = PALETTE.health;
    ctx.fillRect(x - 18 * size, y - 26 * size, 36 * size * (wolf.hp / wolf.maxHp), 5);
  }
}

function drawPlayer(ctx, state, light) {
  const p = state.player;
  const { x, y } = p;
  const bob = p.moving ? Math.sin(state.time * 11) * 2 : 0;
  const ang = Math.atan2(p.facingY, p.facingX);
  shadow(ctx, x, y + 14, 15, 5);
  ctx.save();
  if (p.hurtT > 0 && Math.floor(state.time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // Everything below is drawn relative to the ranger's feet (0, 0).
  ctx.translate(x, y + bob * 0.4);
  // Spear in hand, pointing where the ranger faces.
  if (p.hasSpear) {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(ang) * 18, -Math.sin(ang) * 18);
    ctx.lineTo(Math.cos(ang) * 30, Math.sin(ang) * 30);
    ctx.stroke();
    ctx.fillStyle = '#c9d2dc';
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 30, Math.sin(ang) * 30);
    ctx.lineTo(Math.cos(ang) * 40, Math.sin(ang) * 40);
    ctx.lineTo(Math.cos(ang) * 30 + Math.cos(ang + Math.PI / 2) * 4, Math.sin(ang) * 30 + Math.sin(ang + Math.PI / 2) * 4);
    ctx.closePath();
    ctx.fill();
  }
  // Torch flame in the off hand.
  if (p.hasTorch) {
    const tx = -p.facingX * 14 - p.facingY * 10;
    const ty = -p.facingY * 14 + p.facingX * 10;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 16 - Math.sin(state.time * 15) * 2);
    ctx.quadraticCurveTo(tx + 6, ty - 6, tx + 3, ty + 2);
    ctx.quadraticCurveTo(tx, ty + 5, tx - 3, ty + 2);
    ctx.quadraticCurveTo(tx - 6, ty - 6, tx, ty - 16 - Math.sin(state.time * 15) * 2);
    ctx.fill();
  }
  // Cloak, with a dark outline so it reads against snow and firelight.
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.strokeStyle = '#4a1e16';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(15, -12, 13, 12);
  ctx.lineTo(-13, 12);
  ctx.quadraticCurveTo(-15, -12, 0, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#5a241b';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, 12);
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(0, -20, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(p.facingX * 3, -19 + p.facingY * 2, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Backpack.
  ctx.fillStyle = '#5a4028';
  ctx.beginPath();
  ctx.roundRect(-16, -10, 8, 14, 3);
  ctx.fill();
  // Axe swing arc.
  if (p.swingT > 0) {
    const sweep = (1 - p.swingT / 0.3) * 1.8 - 0.9;
    ctx.strokeStyle = 'rgba(242, 232, 213, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 34, ang - 0.5 + sweep, ang + 0.4 + sweep);
    ctx.stroke();
  }
  // Attack arc.
  if (p.attackT > 0) {
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, p.hasSpear ? 96 : 72, ang - 0.9, ang + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGhost(ctx, state) {
  if (!state.craftOpen) return;
  const recipes = ['campfire', 'shelter', 'snare'];
  const id = ['campfire', 'shelter', 'torch', 'spear', 'snare'][state.craftSel];
  if (!recipes.includes(id)) return;
  const spot = placementSpot(state);
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (id === 'campfire') {
    ctx.fillStyle = spot.ok ? '#ffb347' : '#d64545';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'shelter') {
    ctx.fillStyle = spot.ok ? '#8a6a3a' : '#d64545';
    ctx.beginPath();
    ctx.moveTo(spot.x - 44, spot.y + 8);
    ctx.lineTo(spot.x + 44, spot.y + 8);
    ctx.lineTo(spot.x + 30, spot.y - 34);
    ctx.lineTo(spot.x - 30, spot.y - 34);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = spot.ok ? '#ffd76a' : '#d64545';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnow(ctx, state, cam) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const intensity = state.weather.intensity;
  for (const flake of state.snow) {
    const sx = flake.x - cam.x;
    const sy = flake.y - cam.y;
    if (sx < -10 || sx > VIEW.width + 10 || sy < -10 || sy > VIEW.height + 10) continue;
    ctx.globalAlpha = 0.35 + 0.5 * intensity;
    ctx.beginPath();
    ctx.arc(sx, sy, flake.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state, cam) {
  ctx.textAlign = 'center';
  ctx.font = `bold 15px ${FONT_HUD}`;
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

function drawWorld(ctx, state) {
  const cam = state.camera;
  const light = lightLevel(state);
  const phase = phaseName(state);
  // Ground snow, shaded by the light.
  const ground = phase === 'night' ? mixColor('#3d4a63', '#5d6d8a', light * 3) : mixColor(PALETTE.snowDusk, PALETTE.snowDay, light);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifts.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (const drift of state.drifts) {
    const sx = drift.x - cam.x;
    const sy = drift.y - cam.y;
    if (sx < -drift.r || sx > VIEW.width + drift.r || sy < -drift.r || sy > VIEW.height + drift.r) continue;
    ctx.beginPath();
    ctx.ellipse(sx, sy, drift.r, drift.r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The creek, east side.
  ctx.strokeStyle = mixColor('#3d6f96', PALETTE.creek, light);
  ctx.lineCap = 'round';
  for (let i = 0; i < state.creek.length; i += 1) {
    const pt = state.creek[i];
    ctx.lineWidth = pt.r * 2;
    ctx.beginPath();
    ctx.moveTo(pt.x - cam.x, pt.y - cam.y);
    const next = state.creek[Math.min(i + 1, state.creek.length - 1)];
    ctx.lineTo(next.x - cam.x, next.y - cam.y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (const pt of state.creek) {
    ctx.beginPath();
    ctx.arc(pt.x - cam.x + Math.sin(state.time * 1.4 + pt.y * 0.02) * 6, pt.y - cam.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();
  }

  // Everything standing, drawn back to front by its feet.
  const drawables = [];
  for (const pine of state.pines) if (pine.hp > 0) drawables.push({ y: pine.y, fn: () => drawPine(ctx, pine, light, state.time) });
  for (const rock of state.rocks) if (rock.hp > 0) drawables.push({ y: rock.y, fn: () => drawRock(ctx, rock, light) });
  for (const bush of state.bushes) drawables.push({ y: bush.y, fn: () => drawBush(ctx, bush, light) });
  for (const snare of state.snares) drawables.push({ y: snare.y, fn: () => drawSnare(ctx, snare) });
  if (state.shelter) drawables.push({ y: state.shelter.y, fn: () => drawShelter(ctx, state.shelter, light) });
  if (state.fire) drawables.push({ y: state.fire.y, fn: () => drawFire(ctx, state.fire, state.time, light) });
  drawables.push({ y: state.outpost.y, fn: () => drawOutpost(ctx, state.outpost, light) });
  for (const rabbit of state.rabbits) drawables.push({ y: rabbit.y, fn: () => drawRabbit(ctx, rabbit, light) });
  for (const wolf of state.wolves) drawables.push({ y: wolf.y, fn: () => drawWolf(ctx, wolf, light, state.time) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state, light) });
  drawables.sort((a, b) => a.y - b.y);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const d of drawables) d.fn();
  drawGhost(ctx, state);
  ctx.restore();

  // Embers rising from the fire.
  if (state.fire && state.fire.lit) {
    ctx.fillStyle = '#ffb347';
    for (const e of state.embers) {
      ctx.globalAlpha = Math.max(0, 1 - e.t / e.life);
      ctx.beginPath();
      ctx.arc(e.x - cam.x, e.y - cam.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Falling snow, in screen space.
  drawSnow(ctx, state, cam);
  drawFloats(ctx, state, cam);

  // Night darkness, then the firelight and torchlight cut back through it.
  const darkness = Math.max(0, (0.55 - light) / 0.55) * 0.66;
  if (darkness > 0.01) {
    ctx.fillStyle = `rgba(8, 12, 28, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.globalCompositeOperation = 'lighter';
    if (state.fire && state.fire.lit) {
      const flicker = FIRE.radius * (1 + Math.sin(state.time * 9) * 0.05);
      const glow = ctx.createRadialGradient(state.fire.x - cam.x, state.fire.y - cam.y, 10, state.fire.x - cam.x, state.fire.y - cam.y, flicker);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
      glow.addColorStop(0.55, 'rgba(255, 140, 40, 0.18)');
      glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(state.fire.x - cam.x - flicker, state.fire.y - cam.y - flicker, flicker * 2, flicker * 2);
    }
    if (state.player.hasTorch) {
      const glow = ctx.createRadialGradient(state.player.x - cam.x, state.player.y - cam.y, 8, state.player.x - cam.x, state.player.y - cam.y, 130);
      glow.addColorStop(0, 'rgba(255, 190, 90, 0.32)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(state.player.x - cam.x - 130, state.player.y - cam.y - 130, 260, 260);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // A soft vignette, so the eye stays in the middle of the valley.
  const vignette = ctx.createRadialGradient(640, 360, 320, 640, 360, 760);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 64px ${FONT_TITLE}`;
  ctx.fillText('EMBERFALL RIDGE', 640, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `26px ${FONT_TITLE}`;
  ctx.fillText('Five nights on Blackpine Ridge', 640, 264);
  ctx.font = `17px ${FONT_HUD}`;
  ctx.fillStyle = '#d8c49a';
  ctx.fillText('You are Wren, the last ranger. The supply road is snowed shut.', 640, 310);
  ctx.fillText('Gather wood, stone and berries. Build a fire. Hold it against the wolves', 640, 336);
  ctx.fillText('until the dawn patrol arrives on the morning of day six.', 640, 362);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT_HUD}`;
  const blink = Math.floor(state.time * 1.6) % 2 === 0;
  if (blink) ctx.fillText('Press SPACE or click to begin', 640, 440);
  ctx.font = `15px ${FONT_HUD}`;
  ctx.fillStyle = '#cbb98f';
  ctx.fillText('WASD move · E gather · Space attack · Q eat · F feed the fire · B craft · 1–5 craft', 640, 500);
  ctx.fillText('Gather at the pine grove, the creek stones and the berry thicket — then hold the fire.', 640, 526);
  if (best > 0) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = `bold 16px ${FONT_HUD}`;
    ctx.fillText(`Best score: ${best}`, 640, 570);
  }
}

function drawOver(ctx, state, best) {
  ctx.fillStyle = state.won ? 'rgba(20, 26, 12, 0.72)' : 'rgba(12, 16, 28, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.won ? '#ffd76a' : '#9db4d6';
  ctx.font = `bold 56px ${FONT_TITLE}`;
  ctx.fillText(state.won ? 'YOU SURVIVED' : 'YOU PERISHED', 640, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT_TITLE}`;
  ctx.fillText(
    state.won
      ? 'Five nights held. The dawn patrol found the fire still burning.'
      : `The ridge took Wren on night ${state.day}. The snow keeps what it takes.`,
    640, 300,
  );
  ctx.font = `18px ${FONT_HUD}`;
  ctx.fillText(`Nights survived: ${state.nightsSurvived} / 5    Wolves driven off: ${state.kills}    Score: ${scoreOf(state)}`, 640, 350);
  if (scoreOf(state) > best) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = `bold 18px ${FONT_HUD}`;
    ctx.fillText('A new best score.', 640, 388);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT_HUD}`;
  const blink = Math.floor(state.time * 1.6) % 2 === 0;
  if (blink) ctx.fillText('Press SPACE or click to try again', 640, 450);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT_TITLE}`;
  ctx.fillText('PAUSED', 640, 340);
  ctx.font = `18px ${FONT_HUD}`;
  ctx.fillText('Press P or Escape to keep going.', 640, 384);
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  return {
    draw(state, screen, best) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawWorld(ctx, state);
      if (screen === SCREEN_PLAY) drawHud(ctx, state);
      else if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
      else if (screen === SCREEN_PAUSED) {
        drawHud(ctx, state);
        drawPaused(ctx);
      } else if (screen === SCREEN_OVER) drawOver(ctx, state, best);
    },
  };
}
