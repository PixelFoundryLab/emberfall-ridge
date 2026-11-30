// Keyboard and pointer input for Emberfall Ridge. Held keys steer the ranger;
// one-shot presses (attack, interact, eat, fuel, craft, pause) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost
// and never counted twice. The mouse aims attacks and clicks the craft panel.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_ATTACK = 4;
export const ACTION_INTERACT = 8;
export const ACTION_EAT = 16;
export const ACTION_FUEL = 32;
export const ACTION_CRAFT_PANEL = 64;
export const ACTION_CRAFT_1 = 128;
export const ACTION_CRAFT_2 = 256;
export const ACTION_CRAFT_3 = 512;
export const ACTION_CRAFT_4 = 1024;
export const ACTION_CRAFT_5 = 2048;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const ATTACK = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const INTERACT = new Set(['KeyE']);
const EAT = new Set(['KeyQ']);
const FUEL = new Set(['KeyF']);
const CRAFT_PANEL = new Set(['KeyB']);
const CRAFT_KEYS = { Digit1: ACTION_CRAFT_1, Digit2: ACTION_CRAFT_2, Digit3: ACTION_CRAFT_3, Digit4: ACTION_CRAFT_4, Digit5: ACTION_CRAFT_5 };

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseClicked = false;

  function keyDown(event) {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (INTERACT.has(event.code)) {
      // E is both a one-shot swing and a held gather: track it in `held` too.
      held.add(event.code);
      actions |= ACTION_INTERACT;
    } else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (ATTACK.has(event.code)) actions |= ACTION_ATTACK;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (INTERACT.has(event.code)) actions |= ACTION_INTERACT;
    else if (EAT.has(event.code)) actions |= ACTION_EAT;
    else if (FUEL.has(event.code)) actions |= ACTION_FUEL;
    else if (CRAFT_PANEL.has(event.code)) actions |= ACTION_CRAFT_PANEL;
    else if (CRAFT_KEYS[event.code]) actions |= CRAFT_KEYS[event.code];
    else return;
    event.preventDefault();
  }

  function keyUp(event) {
    held.delete(event.code);
  }

  function pointerMove(event) {
    const rect = target.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }

  function pointerDown(event) {
    pointerMove(event);
    mouseClicked = true;
    actions |= ACTION_ATTACK;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointermove', pointerMove);
  target.addEventListener('pointerdown', pointerDown);

  function hasAny(codes) {
    for (const code of codes) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Steering direction, normalised, from WASD or the arrow keys. */
    move() {
      const x = (hasAny(RIGHT) ? 1 : 0) - (hasAny(LEFT) ? 1 : 0);
      const y = (hasAny(DOWN) ? 1 : 0) - (hasAny(UP) ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** True while E is held down, for hold-to-gather. */
    interactHeld() {
      return held.has('KeyE');
    },
    /** Mouse position in canvas CSS pixels, and whether it was just clicked. */
    mouse() {
      return { x: mouseX, y: mouseY, clicked: mouseClicked };
    },
    clearClick() {
      mouseClicked = false;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
