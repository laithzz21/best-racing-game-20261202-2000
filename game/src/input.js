// Keyboard and mouse input. Keys drive directly; holding the mouse button
// accelerates and the car steers toward the pointer. Clicks are reported as
// one-shot events so menus can use buttons.

export function createInput(canvas, view) {
  const keys = new Set();
  const input = {
    keys,
    pointer: { x: view.width / 2, y: view.height / 3, down: false },
    click: null,      // {x, y} in view coordinates, consumed by main.js
    pressed: new Set(), // one-shot key codes, consumed by main.js
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); input.pointer.down = false; });

  function toView(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * view.width,
      y: ((e.clientY - r.top) / r.height) * view.height,
    };
  }
  canvas.addEventListener('pointermove', (e) => {
    const p = toView(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toView(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.down = true;
    input.click = p;
  });
  window.addEventListener('pointerup', () => { input.pointer.down = false; });
  return input;
}

const has = (keys, ...codes) => codes.some((c) => keys.has(c));

/**
 * Driving input for the player. `carScreenAngle` is the car's heading as
 * drawn; mouse steering turns toward the pointer relative to screen centre,
 * where the camera keeps the car.
 */
export function playerInput(input, view, carAngle) {
  const keys = input.keys;
  let throttle = has(keys, 'KeyW', 'ArrowUp') ? 1 : 0;
  let brake = has(keys, 'KeyS', 'ArrowDown') ? 1 : 0;
  let steer = (has(keys, 'KeyD', 'ArrowRight') ? 1 : 0) - (has(keys, 'KeyA', 'ArrowLeft') ? 1 : 0);
  if (input.pointer.down) {
    throttle = 1;
    const dx = input.pointer.x - view.width / 2;
    const dy = input.pointer.y - view.height / 2;
    if (Math.hypot(dx, dy) > 46) {
      let diff = Math.atan2(dy, dx) - carAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = Math.max(-1, Math.min(1, diff * 1.9));
    }
  }
  return { throttle, brake, steer, drift: keys.has('Space') || keys.has('ShiftLeft') };
}
