// input.js — keyboard + mouse input.
// One job: track which keys are held, which were just pressed, and where
// the mouse clicked, so main.js can read intent without touching the DOM.

export function createInput(canvas) {
  const input = {
    keys: new Set(), // currently held key codes
    pressed: new Set(), // codes pressed since the last endFrame()
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };

  const blocked = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  window.addEventListener('keydown', (e) => {
    if (blocked.has(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });

  return input;
}

// True while any of the given codes is held down.
export function isDown(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

// True once for a key pressed since the last endFrame(); consumes it.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// True once for a mouse click since the last endFrame(); consumes it.
export function wasClicked(input) {
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    return true;
  }
  return false;
}

// Call once per frame after the game has read input, to clear edge events.
export function endFrame(input) {
  input.pressed.clear();
}

// Movement direction from WASD / arrow keys, normalised. {x, y} in -1..1.
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (isDown(input, 'KeyA', 'ArrowLeft')) x -= 1;
  if (isDown(input, 'KeyD', 'ArrowRight')) x += 1;
  if (isDown(input, 'KeyW', 'ArrowUp')) y -= 1;
  if (isDown(input, 'KeyS', 'ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}
