// Keyboard + mouse input, one job: turn raw events into a small frame of
// intent the world can read. Dash and restart are edge-triggered so holding
// the key does not re-fire them every frame.

const KEYS = new Set();

export function createInput(canvas) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    dash: false,      // edge: true for exactly one frame after Space / click
    restart: false,   // edge: true for exactly one frame after R
    mouseX: null,
    mouseY: null,
    mouseActive: false,
  };

  function readKeys() {
    input.left = KEYS.has('ArrowLeft') || KEYS.has('KeyA');
    input.right = KEYS.has('ArrowRight') || KEYS.has('KeyD');
    input.up = KEYS.has('ArrowUp') || KEYS.has('KeyW');
    input.down = KEYS.has('ArrowDown') || KEYS.has('KeyS');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      if (!KEYS.has('Space')) input.dash = true;
      e.preventDefault();
    }
    if (e.code === 'KeyR') {
      if (!KEYS.has('KeyR')) input.restart = true;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    KEYS.add(e.code);
    readKeys();
  });
  window.addEventListener('keyup', (e) => {
    KEYS.delete(e.code);
    readKeys();
  });
  window.addEventListener('blur', () => {
    KEYS.clear();
    readKeys();
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseActive = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseActive = true;
    input.dash = true;
  });

  // Called at the end of each frame: edges live for one frame only.
  input.endFrame = () => {
    input.dash = false;
    input.restart = false;
  };

  // Scripted input for the self-test and the deterministic screenshot scenes:
  // drive the ship toward a point, optionally dashing.
  input.script = null;
  input.applyScript = (ship) => {
    if (!input.script) return false;
    const s = input.script;
    input.left = ship.x > s.x + 6;
    input.right = ship.x < s.x - 6;
    input.up = ship.y > s.y + 6;
    input.down = ship.y < s.y - 6;
    if (s.dash) {
      input.dash = true;
      s.dash = false;
    }
    return true;
  };

  return input;
}
