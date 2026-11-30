// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over. The title screen's valley stays alive behind the words.
//
// ?seed=N fixes the valley. ?shot=cover|day|dusk|dawn (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN, EVENT_NIGHTFALL, EVENT_DAWN, EVENT_HURT, EVENT_GATHER, EVENT_CRAFT } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_ATTACK, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
world.state.seed = seed;
const renderer = createRenderer(canvas);
const audio = createAudio();
// Playtests and the shot tool read the live game through this handle.
window.__emberfall = { world, state: world.state };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const rawInput = createInput(canvas);
  // The canvas stretches to the window; scale the mouse back to the 1280x720 game space.
  const input = {
    ...rawInput,
    mouse() {
      const rect = canvas.getBoundingClientRect();
      const m = rawInput.mouse();
      return {
        x: (m.x / Math.max(1, rect.width)) * 1280,
        y: (m.y / Math.max(1, rect.height)) * 720,
        clicked: m.clicked,
      };
    },
  };
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Sound starts on the first gesture, as browsers require.
  const unlock = () => audio.unlock();
  window.addEventListener('keydown', unlock, { once: true });
  window.addEventListener('pointerdown', unlock, { once: true });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.seed = seed;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survive five nights on Blackpine Ridge.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = world.state.nightsSurvived * 100 + world.state.kills * 25;
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(world.state.won ? `You survived. Score ${score}.` : `You perished. Score ${score}.`);
  }

  function playEvents(events) {
    if (events & EVENT_NIGHTFALL) audio.howl();
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_OVER) audio.lose();
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_HURT) audio.hurt();
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM || actions & ACTION_ATTACK) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    return actions;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen still reads its one-shot keys, or Space would never start the game.
      const actions = input.takeActions();
      handleActions(actions);
      if (screen === SCREEN_TITLE) world.stepDemo(STEP);
      return 0;
    }
    const actions = input.takeActions();
    const remaining = handleActions(actions);
    if (screen !== SCREEN_PLAY) return 0;
    const events = world.step(STEP, input, remaining);
    playEvents(events);
    if (events & (EVENT_OVER | EVENT_WIN)) endGame();
    return events;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let guard = 0;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY) && guard < 8) {
        step();
        accumulator -= STEP;
        guard += 1;
      }
      if (guard >= 8) accumulator = 0;
    } else {
      accumulator = 0;
      // Paused and over screens still need their one-shot keys read.
      if (screen === SCREEN_PAUSED || screen === SCREEN_OVER) {
        const actions = input.takeActions();
        handleActions(actions);
      }
    }
    // The fire crackles while it burns.
    if (world.state.fire && world.state.fire.lit) audio.startCrackleLoop();
    else audio.stopCrackleLoop();
    window.__emberfall.screen = screen;
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall Ridge. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
