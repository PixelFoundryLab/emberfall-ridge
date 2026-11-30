// The day-night cycle, the light, and the weather over Blackpine Ridge.
// One day is gathering light, one night is wolf dark; the last minutes of day
// slide into dusk, the first minutes of day break into dawn. The light level
// drives the renderer's palette, the wolves' courage and the cold.

import { DAY_LEN, NIGHT_LEN, NIGHTS_TO_SURVIVE } from './config.js';

/** 'day' | 'dusk' | 'night' | 'dawn' from the state's clock. */
export function phaseName(state) {
  if (state.phase === 'night') return 'night';
  if (state.phaseT > DAY_LEN - 12) return 'dusk';
  if (state.phaseT < 8) return 'dawn';
  return 'day';
}

/** 0 (pitch dark) to 1 (full daylight). Dusk and dawn are the long slide between. */
export function lightLevel(state) {
  if (state.phase === 'night') {
    // A little moonlight at first, deeper dark mid-night, then a first grey hint before dawn.
    const t = state.phaseT / NIGHT_LEN;
    return 0.16 + 0.06 * Math.sin(t * Math.PI);
  }
  const t = state.phaseT / DAY_LEN;
  if (t > (DAY_LEN - 12) / DAY_LEN) {
    // Dusk: light falls from 0.85 to night's 0.18.
    const k = (t - (DAY_LEN - 12) / DAY_LEN) / (12 / DAY_LEN);
    return 0.85 - 0.67 * k;
  }
  if (t < 8 / DAY_LEN) {
    // Dawn: light climbs from 0.3 to full day.
    const k = t / (8 / DAY_LEN);
    return 0.3 + 0.7 * k;
  }
  return 1;
}

export function isNight(state) {
  return state.phase === 'night';
}

export function dayLabel(state) {
  if (state.phase === 'night') return `NIGHT ${state.day} / ${NIGHTS_TO_SURVIVE}`;
  return `DAY ${state.day} / ${NIGHTS_TO_SURVIVE + 1}`;
}

/** Fraction of the current phase that has passed, 0 to 1. */
export function phaseFraction(state) {
  const len = state.phase === 'night' ? NIGHT_LEN : DAY_LEN;
  return Math.min(1, state.phaseT / len);
}

/** Advance the clock by dt seconds. Returns 'nightfall' | 'dawn' | null. */
export function advanceClock(state, dt) {
  state.time += dt;
  state.phaseT += dt;
  const len = state.phase === 'night' ? NIGHT_LEN : DAY_LEN;
  if (state.phaseT < len) return null;
  state.phaseT = 0;
  if (state.phase === 'day') {
    state.phase = 'night';
    return 'nightfall';
  }
  state.phase = 'day';
  state.day += 1;
  return 'dawn';
}

/** Snowfall and wind: heavier and gustier at night, calm at midday. */
export function updateWeather(state, dt, random) {
  const w = state.weather;
  const night = state.phase === 'night';
  const targetIntensity = night ? 0.85 : 0.35 + 0.2 * Math.sin(state.time * 0.05);
  w.intensity += (targetIntensity - w.intensity) * dt * 0.2;
  w.gust += (random() - 0.5) * dt * 2.2;
  w.gust = Math.max(-1.6, Math.min(1.6, w.gust));
  w.wind = Math.sin(state.time * 0.11) * 0.9 + w.gust;
  // Snowflakes recycle: each has a world position and a fall speed.
  for (const flake of state.snow) {
    flake.y += flake.speed * dt;
    flake.x += (w.wind * 26 + Math.sin(state.time * 2 + flake.phase) * 12) * dt;
    if (flake.y > state.cameraBottom + 40) {
      flake.y = state.cameraTop - 20;
      flake.x = state.cameraLeft + random() * (state.cameraRight - state.cameraLeft);
    }
    if (flake.x < state.cameraLeft - 20) flake.x = state.cameraRight + 10;
    if (flake.x > state.cameraRight + 20) flake.x = state.cameraLeft - 10;
  }
}
