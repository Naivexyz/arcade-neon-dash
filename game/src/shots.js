// Deterministic screenshot scenes: ?shot=start|play|surge|end&seed=7.
// Each scene builds a fixed world state with the seeded RNG, then freezes
// the simulation so the capture is the same every run. Two fixes baked in
// from play-testing: the end scene clears every banner and popup before it
// draws, and the play/surge scenes pin the ship to the centre of the field
// so it never drifts into a HUD corner.

import { VIEW_W, VIEW_H } from './config.js';
import { resetRun, showBanner } from './world.js';
import { makeEmber, makeShard, makePopup, patterns } from './entities.js';
import { mulberry32, range } from './random.js';

const CENTRE = { x: VIEW_W / 2, y: 400 };

function seedField(world, rng, emberCount, shardCount) {
  // Keep the field clear of the HUD band (top ~120 px) so no ember or shard
  // ever sits on the score, hearts or wave readout.
  for (let i = 0; i < emberCount; i++) {
    const e = makeEmber(rng, undefined, range(rng, 130, 600), 1);
    world.embers.push(e);
  }
  for (let i = 0; i < shardCount; i++) {
    const s = makeShard(rng, undefined, range(rng, 130, 560), 1);
    world.shards.push(s);
  }
}

export function setupShot(world, input, shot) {
  const seed = 7;
  const rng = mulberry32(seed);
  world.rng = rng;
  world.frozen = false;

  if (shot === 'start') {
    world.state = 'title';
    world.best = 1540;
    seedField(world, rng, 14, 4);
    world.time = 1.2;
    world.frozen = true;
    return;
  }

  resetRun(world);
  if (shot === 'play') {
    // A curated mid-run moment, not a blind autopilot (which kept dying
    // twice in nine seconds and left the shot at 1 life and a low score):
    // wave 2, a healthy combo, two lives, a busy field, ship dead centre.
    world.wave = 2;
    world.score = 2545;
    world.embersInWave = 12;
    world.chain = 20;
    world.comboTimer = 2.4;
    world.lives = 2;
    world.stats.embers = 32;
    world.stats.grazes = 4;
    world.stats.shatters = 2;
    world.stats.bestCombo = 6;
    seedField(world, rng, 12, 5);
    world.popups.push(makePopup(560, 330, '+40', '#ffe9a8'));
    world.popups.push(makePopup(760, 300, '+15 GRAZE', '#59e3ff'));
    world.ship.x = CENTRE.x;
    world.ship.y = CENTRE.y;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.banner = '';
    world.bannerTimer = 0;
    world.time = 9;
    world.frozen = true;
    return;
  }

  if (shot === 'surge') {
    world.wave = 5;
    world.embersInWave = 12;
    world.score = 1240;
    world.chain = 16;
    world.comboTimer = 2.1;
    world.lives = 2;
    patterns.surgeWall(rng, world, 640); // gap dead centre: the shot must show it
    // The wall spawns just above the screen; drop it into view so the shot
    // actually shows the wall sweeping down with its one gap.
    for (const s of world.shards) {
      if (s.wall) s.y = 290 + (s.x % 3) * 4;
    }
    seedField(world, rng, 8, 0);
    world.ship.x = CENTRE.x;
    world.ship.y = 480;
    world.ship.vx = 0;
    world.ship.vy = 0;
    showBanner(world, 'WAVE 5 — SURGE WALL', 99);
    world.popups.push(makePopup(430, 390, '+15 GRAZE', '#59e3ff'));
    world.popups.push(makePopup(830, 360, '+25 SHATTER', '#ff9ebb'));
    world.time = 12;
    world.frozen = true;
    return;
  }

  if (shot === 'end') {
    world.state = 'over';
    world.score = 2870;
    world.best = 2870;
    world.newBest = true;
    world.wave = 3;
    world.lives = 0;
    world.stats.embers = 41;
    world.stats.goldens = 3;
    world.stats.grazes = 9;
    world.stats.shatters = 6;
    world.stats.dashes = 11;
    world.stats.bestCombo = 8;
    world.stats.timePlayed = 96;
    // The fix: no banner, no popups, no flash can bleed through the panel.
    world.banner = '';
    world.bannerTimer = 0;
    world.popups.length = 0;
    world.particles.length = 0;
    world.flash = 0;
    world.shake = 0;
    world.time = 96;
    world.frozen = true;
    return;
  }
}
