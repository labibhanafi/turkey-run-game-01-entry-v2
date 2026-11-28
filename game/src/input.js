// Keyboard and pointer input. Held keys steer; one-shot presses (start, jump,
// dash, hide, pause, mute) queue as bit flags and are taken once by the loop,
// so a press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_DASH = 8;
export const ACTION_HIDE = 16;
export const ACTION_MUTE = 32;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const CONFIRM_KEYS = new Set(['Enter']);
const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DASH_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'KeyX']);
const HIDE_KEYS = new Set(['KeyH', 'ArrowDown', 'KeyS']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(target) {
  let holdingLeft = false;
  let holdingRight = false;
  let queued = 0;
  let pointerDown = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT_KEYS.has(event.code)) holdingLeft = true;
    else if (RIGHT_KEYS.has(event.code)) holdingRight = true;
    else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_CONFIRM;
    } else if (JUMP_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_JUMP;
    } else if (DASH_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_DASH;
    } else if (HIDE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_HIDE;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) holdingLeft = false;
    else if (RIGHT_KEYS.has(event.code)) holdingRight = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    holdingLeft = false;
    holdingRight = false;
  });
  target.addEventListener('pointerdown', (event) => {
    pointerDown = { x: event.clientX, y: event.clientY };
    queued |= ACTION_CONFIRM;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (holdingRight ? 1 : 0) - (holdingLeft ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
    /** The last pointer-down position in client pixels, or null. */
    takePointer() {
      const taken = pointerDown;
      pointerDown = null;
      return taken;
    },
  };
}
