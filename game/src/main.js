// Boot and frame loop for EMBERFIELD. Also the ?selftest=1 harness: it plays
// 30 simulated seconds with a scripted pilot, counts frames and errors, and
// reports SELFTEST OK into the page and the console.

import { VIEW_W, VIEW_H, SELFTEST_SECONDS } from './config.js';
import { mulberry32 } from './random.js';
import { createInput, } from './input.js';
import { createWorld, updateWorld, resetRun } from './world.js';
import { render } from './render.js';
import { setupShot } from './shots.js';
import { makeStars } from './entities.js';
import { unlockAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const rng = mulberry32(seed);

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const world = createWorld(rng);
world.stars = makeStars(mulberry32(1234), 130);
const input = createInput(canvas);

let errors = 0;
window.addEventListener('error', () => { errors += 1; });

function frame(dt) {
  updateWorld(world, input, dt);
  render(ctx, world);
  input.endFrame();
}

// ---- self-test ----
if (params.get('selftest') === '1') {
  const report = document.createElement('div');
  report.id = 'selftest';
  document.body.appendChild(report);
  resetRun(world);
  let frames = 0;
  const dt = 1 / 60;
  const total = Math.round(SELFTEST_SECONDS / dt);
  for (let f = 0; f < total; f++) {
    // Scripted pilot: chase the nearest ember, dash at close shards.
    let target = null;
    let best = Infinity;
    for (const e of world.embers) {
      const d = Math.hypot(e.x - world.ship.x, e.y - world.ship.y);
      if (d < best) {
        best = d;
        target = e;
      }
    }
    if (world.state === 'play' && target) {
      input.script = { x: target.x, y: target.y, dash: false };
      for (const s of world.shards) {
        if (Math.hypot(s.x - world.ship.x, s.y - world.ship.y) < 110) {
          input.script.dash = true;
          break;
        }
      }
    } else if (world.state === 'over') {
      // A blind pilot dies; restart and keep playing to prove R works.
      input.restart = true;
    }
    try {
      frame(dt);
    } catch (err) {
      errors += 1;
      console.error(err);
    }
    frames += 1;
    input.script = null;
  }
  const line = `SELFTEST ${errors === 0 ? 'OK' : 'FAIL'} frames=${frames} errors=${errors} state=${world.state} score=${world.score} wave=${world.wave} lives=${world.lives} embers=${world.stats.embers}`;
  report.textContent = line;
  document.title = line;
  console.log(line);
} else if (params.get('shot')) {
  setupShot(world, input, params.get('shot'));
  // Frozen scenes still render every frame (twinkle uses world.time, fixed).
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    render(ctx, world);
    void dt;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame(dt);
    requestAnimationFrame(loop);
  };
  window.addEventListener('keydown', unlockAudio, { once: true });
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  requestAnimationFrame(loop);
}
