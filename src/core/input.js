// Keyboard, mouse and pointer lock.
// Call endFrame() once per frame, after every module has read the input.

const keysDown = new Set();
const keysPressed = new Set(); // went down this frame
const buttonsDown = new Set();
const buttonsPressed = new Set();
const mouseDelta = { x: 0, y: 0 };

let target = null;

export function init(canvas) {
  target = canvas;

  window.addEventListener('keydown', (event) => {
    // F3 opens "find" and Space/arrow keys scroll in some browsers.
    if (['F3', 'Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    if (!event.repeat) keysPressed.add(event.code);
    keysDown.add(event.code);
  });
  window.addEventListener('keyup', (event) => keysDown.delete(event.code));

  window.addEventListener('mousedown', (event) => {
    buttonsDown.add(event.button);
    buttonsPressed.add(event.button);
  });
  window.addEventListener('mouseup', (event) => buttonsDown.delete(event.button));

  window.addEventListener('mousemove', (event) => {
    if (!isPointerLocked()) return;
    mouseDelta.x += event.movementX;
    mouseDelta.y += event.movementY;
  });

  // Right click is used for blocking, so the browser menu stays off.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  // Release everything when the window loses focus so keys do not get stuck.
  window.addEventListener('blur', clear);
}

/** True while the key (KeyboardEvent.code, e.g. 'KeyW') is held. */
export function isDown(code) {
  return keysDown.has(code);
}

/** True only on the frame the key went down. */
export function wasPressed(code) {
  return keysPressed.has(code);
}

/** Mouse buttons: 0 = left, 2 = right. */
export function isMouseDown(button) {
  return buttonsDown.has(button);
}

export function wasMousePressed(button) {
  return buttonsPressed.has(button);
}

/** Mouse movement since the last frame, in pixels. */
export function getMouseDelta() {
  return mouseDelta;
}

export function isPointerLocked() {
  return document.pointerLockElement === target;
}

/** Must be called from a user gesture (click). Resolves to true on success. */
export async function requestPointerLock() {
  try {
    await target.requestPointerLock();
    return true;
  } catch {
    // Chrome refuses a new lock for about a second after Esc released it.
    return false;
  }
}

export function exitPointerLock() {
  if (isPointerLocked()) document.exitPointerLock();
}

export function endFrame() {
  keysPressed.clear();
  buttonsPressed.clear();
  mouseDelta.x = 0;
  mouseDelta.y = 0;
}

function clear() {
  keysDown.clear();
  buttonsDown.clear();
  endFrame();
}
