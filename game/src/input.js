// Keyboard and mouse, read fresh every frame. The ship answers arrows or WASD and
// follows the mouse when it moves; Space fires, P pauses, M mutes, Enter confirms.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'fire',
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let mouseX = null;
  let mouseY = null;
  let mouseActive = false;
  let mouseDown = false;

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    held.delete(action);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseActive = true;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouseDown = true;
    pressed.add(ACTION_CONFIRM);
  }
  function onMouseUp() {
    mouseDown = false;
  }
  function onBlur() {
    held.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** The held state this frame: left/right/up/down/fire, and the mouse target. */
    read() {
      return {
        left: held.has('left'),
        right: held.has('right'),
        up: held.has('up'),
        down: held.has('down'),
        fire: held.has('fire') || mouseDown,
        mouseX,
        mouseY,
        mouseActive,
      };
    },
    /** One-shot actions pressed since the last frame: confirm, pause, mute. */
    takePressed() {
      const out = new Set(pressed);
      pressed.clear();
      return out;
    },
  };
}
