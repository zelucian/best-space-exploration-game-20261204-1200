// Starlight Survey — keyboard and mouse, one clear job: turn raw input into pilot intent.
// The world reads `intent` each step; edge-triggered keys (scan, pause, restart) are
// consumed by the shell, which is why they live here as `pressed` flags.

export function createInput() {
  return {
    keys: new Set(),
    // Held thrust direction, -1..1 on each axis (keyboard or autopilot target).
    tx: 0,
    ty: 0,
    surveyHeld: false,
    scanPressed: false,
    pausePressed: false,
    restartPressed: false,
    startPressed: false,
    mutePressed: false,
    // Click-to-fly: a world-space point the ship steers toward, or null.
    target: null,
    targetScreen: null,
  };
}

const KEY_DIRECTIONS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

/** Recompute the held thrust vector from the keys currently down. */
export function refreshThrust(input) {
  let tx = 0;
  let ty = 0;
  for (const code of input.keys) {
    const dir = KEY_DIRECTIONS[code];
    if (dir) { tx += dir[0]; ty += dir[1]; }
  }
  const len = Math.hypot(tx, ty);
  input.tx = len > 0 ? tx / len : 0;
  input.ty = len > 0 ? ty / len : 0;
  input.surveyHeld = input.keys.has('Space');
}

/** Attach listeners to `element`; returns a function that removes them. */
export function attachInput(input, element) {
  function onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'KeyE') input.scanPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'Enter') input.startPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    refreshThrust(input);
  }
  function onKeyUp(event) {
    input.keys.delete(event.code);
    refreshThrust(input);
  }
  function onPointerDown(event) {
    const rect = element.getBoundingClientRect();
    input.targetScreen = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    input.startPressed = true;
  }
  // A right-click over the canvas is a misclick, not a menu: keep the game in focus.
  function onContextMenu(event) {
    event.preventDefault();
  }
  function onBlur() {
    input.keys.clear();
    refreshThrust(input);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('contextmenu', onContextMenu);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    element.removeEventListener('pointerdown', onPointerDown);
    element.removeEventListener('contextmenu', onContextMenu);
  };
}

/** Clear the one-shot flags after the shell has read them. */
export function consumePresses(input) {
  input.scanPressed = false;
  input.pausePressed = false;
  input.restartPressed = false;
  input.startPressed = false;
  input.mutePressed = false;
}
