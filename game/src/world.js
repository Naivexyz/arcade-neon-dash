// World: the state machine, collisions, scoring, waves and death.
// Title -> playing -> game over, with R restarting from anywhere, instantly.

import {
  VIEW_W, VIEW_H, SHIP_RADIUS, SHIP_SPEED, SHIP_ACCEL, DASH_SPEED,
  DASH_TIME, DASH_COOLDOWN, DASH_SHATTER_RADIUS, EMBER_SCORE,
  EMBER_PER_WAVE, GOLDEN_SCORE, GRAZE_RADIUS, GRAZE_SCORE, SHATTER_SCORE,
  COMBO_WINDOW, COMBO_STEP, COMBO_MAX, LIVES_START, INVULN_TIME,
  SHAKE_TIME, FLASH_TIME, BANNER_TIME, SURGE_EVERY, SURGE_BONUS,
  waveRow,
} from './config.js';
import { patterns, makeEmber, makeShard, burst, makePopup } from './entities.js';
import { sfx } from './audio.js';

export function createWorld(rng) {
  const w = {
    rng,
    state: 'title',           // 'title' | 'play' | 'over'
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES_START,
    wave: 1,
    embersInWave: 0,          // embers collected toward the next wave
    chain: 0,                 // consecutive embers inside the combo window
    comboTimer: 0,
    bestChain: 0,
    dashTimer: 0,             // time left in the current dash
    dashCooldown: 0,
    invuln: 0,
    shake: 0,
    flash: 0,
    banner: '',               // big centre banner text
    bannerTimer: 0,
    deathCause: '',
    ship: { x: VIEW_W / 2, y: VIEW_H - 120, vx: 0, vy: 0, angle: 0, dashing: false },
    embers: [],
    shards: [],
    particles: [],
    popups: [],
    stars: [],
    emberTimer: 0,
    shardTimer: 0,
    spiralAngle: 0,
    surgeActive: false,
    surgeGapX: VIEW_W / 2,
    surgeCleared: false,
    frozen: false,            // screenshot scenes freeze the simulation
    stats: freshStats(),
    newBest: false,
  };
  return w;
}

export function freshStats() {
  return {
    embers: 0,
    goldens: 0,
    grazes: 0,
    shatters: 0,
    dashes: 0,
    deaths: 0,
    bestCombo: 0,
    maxWave: 1,
    timePlayed: 0,
  };
}

export function comboMult(world) {
  return Math.min(COMBO_MAX, 1 + Math.floor(world.chain / COMBO_STEP));
}

export function resetRun(world) {
  world.state = 'play';
  world.time = 0;
  world.score = 0;
  world.lives = LIVES_START;
  world.wave = 1;
  world.embersInWave = 0;
  world.chain = 0;
  world.comboTimer = 0;
  world.bestChain = 0;
  world.dashTimer = 0;
  world.dashCooldown = 0;
  world.invuln = 0;
  world.shake = 0;
  world.flash = 0;
  world.banner = '';
  world.bannerTimer = 0;
  world.deathCause = '';
  world.ship.x = VIEW_W / 2;
  world.ship.y = VIEW_H - 120;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.embers.length = 0;
  world.shards.length = 0;
  world.particles.length = 0;
  world.popups.length = 0;
  world.emberTimer = 0;
  world.shardTimer = 0;
  world.spiralAngle = 0;
  world.surgeActive = false;
  world.surgeCleared = false;
  world.stats = freshStats();
  world.newBest = false;
  showBanner(world, 'WAVE 1 — HARVEST', BANNER_TIME);
  sfx.wave();
}

export function showBanner(world, text, dur) {
  world.banner = text;
  world.bannerTimer = dur ?? BANNER_TIME;
}

function addScore(world, pts, x, y, label) {
  world.score += pts;
  if (x !== undefined) world.popups.push(makePopup(x, y, `+${pts}${label ? ' ' + label : ''}`, '#ffe9a8'));
}

function die(world, cause) {
  world.lives -= 1;
  world.stats.deaths += 1;
  world.chain = 0;
  world.comboTimer = 0;
  world.shake = SHAKE_TIME;
  world.flash = FLASH_TIME;
  world.deathCause = cause;
  burst(world.particles, world.ship.x, world.ship.y, '#59e3ff', 26, 320);
  burst(world.particles, world.ship.x, world.ship.y, '#ff5d8f', 18, 240);
  burst(world.particles, world.ship.x, world.ship.y, '#ffb347', 14, 200);
  sfx.death();
  if (world.lives <= 0) {
    world.state = 'over';
    world.banner = '';
    world.bannerTimer = 0;
    world.popups.length = 0;
    world.newBest = world.score > world.best;
    if (world.newBest) world.best = world.score;
    sfx.gameover();
  } else {
    showBanner(world, cause, BANNER_TIME);
    world.invuln = INVULN_TIME;
    world.ship.x = VIEW_W / 2;
    world.ship.y = VIEW_H - 120;
    world.ship.vx = 0;
    world.ship.vy = 0;
  }
}

function advanceWave(world) {
  world.wave += 1;
  world.embersInWave = 0;
  world.stats.maxWave = Math.max(world.stats.maxWave, world.wave);
  if (world.wave % SURGE_EVERY === 0) {
    patterns.surgeWall(world.rng, world);
    showBanner(world, `WAVE ${world.wave} — SURGE WALL`, BANNER_TIME);
    sfx.surge();
  } else {
    showBanner(world, `WAVE ${world.wave}`, BANNER_TIME);
    sfx.wave();
  }
}

export function updateWorld(world, input, dt) {
  if (world.frozen) return;
  world.time += dt;

  // Timers decay in every state so banners and flashes never stick.
  if (world.bannerTimer > 0) {
    world.bannerTimer -= dt;
    if (world.bannerTimer <= 0) world.banner = '';
  }
  if (world.shake > 0) world.shake -= dt;
  if (world.flash > 0) world.flash -= dt;
  for (let i = world.popups.length - 1; i >= 0; i--) {
    const p = world.popups[i];
    p.life -= dt;
    p.y -= 34 * dt;
    if (p.life <= 0) world.popups.splice(i, 1);
  }
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.vy *= 0.985;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  if (input.restart) {
    resetRun(world);
    return;
  }

  if (world.state === 'title') {
    if (input.dash) resetRun(world);
    return;
  }

  if (world.state === 'over') return;

  // ---- playing ----
  world.stats.timePlayed += dt;
  const ship = world.ship;
  const row = waveRow(world.wave);
  const speedMul = row.speed;

  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.chain = 0;
  }
  if (world.invuln > 0) world.invuln -= dt;
  if (world.dashCooldown > 0) world.dashCooldown -= dt;

  // Dash trigger.
  if (input.dash && world.dashCooldown <= 0 && world.dashTimer <= 0) {
    world.dashTimer = DASH_TIME;
    world.dashCooldown = DASH_COOLDOWN;
    world.stats.dashes += 1;
    sfx.dash();
    burst(world.particles, ship.x, ship.y, '#59e3ff', 10, 180);
  }

  // Steering: keyboard velocity, or chase the pointer. Same-frame response:
  // velocity is set from input before anything moves this frame.
  let tx = 0;
  let ty = 0;
  if (input.applyScript && input.applyScript(ship)) {
    tx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    ty = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  } else if (input.mouseActive && input.mouseX !== null && !input.left && !input.right && !input.up && !input.down) {
    const dx = input.mouseX - ship.x;
    const dy = input.mouseY - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      tx = dx / d;
      ty = dy / d;
    }
  } else {
    tx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    ty = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  }
  const mag = Math.hypot(tx, ty) || 1;
  tx /= mag;
  ty /= mag;
  const dashing = world.dashTimer > 0;
  if (world.dashTimer > 0) world.dashTimer -= dt;
  const speed = dashing ? DASH_SPEED : SHIP_SPEED;
  ship.vx += (tx * speed - ship.vx) * Math.min(1, (SHIP_ACCEL / speed) * dt);
  ship.vy += (ty * speed - ship.vy) * Math.min(1, (SHIP_ACCEL / speed) * dt);
  ship.x = Math.max(SHIP_RADIUS, Math.min(VIEW_W - SHIP_RADIUS, ship.x + ship.vx * dt));
  ship.y = Math.max(SHIP_RADIUS + 60, Math.min(VIEW_H - SHIP_RADIUS - 8, ship.y + ship.vy * dt));
  ship.angle = ship.vx * 0.00045;
  ship.dashing = dashing;

  // Spawning.
  world.emberTimer -= dt;
  if (world.emberTimer <= 0) {
    world.emberTimer = row.emberEvery;
    if (row.pattern === 'stream') patterns.stream(world.rng, world, speedMul);
    else if (row.pattern === 'spiral') patterns.spiral(world.rng, world, speedMul);
    else patterns.rain(world.rng, world, speedMul);
  }
  world.shardTimer -= dt;
  if (world.shardTimer <= 0) {
    world.shardTimer = row.shardEvery;
    if (row.pattern === 'stream' || row.pattern === 'spiral') {
      // Stream/spiral beats already drop their own shards; add a lone one.
      world.shards.push(makeShard(world.rng, undefined, undefined, speedMul));
    } else {
      patterns.rainShard(world.rng, world, speedMul);
    }
  }

  // Embers drift and wobble.
  for (let i = world.embers.length - 1; i >= 0; i--) {
    const e = world.embers[i];
    e.wobble += e.wobbleSpeed * dt;
    e.x += (e.vx + Math.cos(e.wobble) * 22) * dt;
    e.y += e.vy * dt;
    if (e.y > VIEW_H + 30) world.embers.splice(i, 1);
  }
  // Shards fall and spin; the surge wall drifts as one slab.
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    s.angle += s.spin * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.y > VIEW_H + 40) {
      if (s.wall && world.surgeActive && !world.surgeCleared) {
        // The whole wall leaving the field counts as cleared.
        world.surgeCleared = true;
      }
      world.shards.splice(i, 1);
    }
  }
  if (world.surgeActive && world.shards.filter((s) => s.wall).length === 0) {
    if (!world.surgeCleared) {
      world.surgeCleared = true;
      addScore(world, SURGE_BONUS, ship.x, ship.y - 40, 'SURGE CLEAR');
    }
    world.surgeActive = false;
  }

  // Dash shatters shards.
  if (dashing) {
    for (let i = world.shards.length - 1; i >= 0; i--) {
      const s = world.shards[i];
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < DASH_SHATTER_RADIUS + s.r) {
        world.shards.splice(i, 1);
        world.stats.shatters += 1;
        addScore(world, SHATTER_SCORE, s.x, s.y, 'SHATTER');
        burst(world.particles, s.x, s.y, '#ff5d8f', 10, 220);
        sfx.shatter();
      }
    }
  }

  // Collisions, only when not invulnerable.
  if (world.invuln <= 0) {
    for (let i = world.embers.length - 1; i >= 0; i--) {
      const e = world.embers[i];
      const d = Math.hypot(e.x - ship.x, e.y - ship.y);
      if (d < e.r + SHIP_RADIUS + 4) {
        world.embers.splice(i, 1);
        world.chain += 1;
        world.comboTimer = COMBO_WINDOW;
        world.bestChain = Math.max(world.bestChain, world.chain);
        world.stats.bestCombo = Math.max(world.stats.bestCombo, comboMult(world));
        const mult = comboMult(world);
        const pts = e.golden ? GOLDEN_SCORE : EMBER_SCORE * mult;
        world.score += pts;
        world.stats.embers += 1;
        if (e.golden) {
          world.stats.goldens += 1;
          world.popups.push(makePopup(e.x, e.y - 12, `+${pts} GOLDEN`, '#ffd34d'));
          burst(world.particles, e.x, e.y, '#ffd34d', 12, 200);
          sfx.golden();
        } else {
          world.popups.push(makePopup(e.x, e.y - 12, `+${pts}`, '#ffe9a8'));
          burst(world.particles, e.x, e.y, '#ffb347', 6, 140);
          sfx.collect(mult);
        }
        world.embersInWave += 1;
        if (world.embersInWave >= EMBER_PER_WAVE) advanceWave(world);
      }
    }
    for (let i = world.shards.length - 1; i >= 0; i--) {
      const s = world.shards[i];
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < s.r + SHIP_RADIUS - 2) {
        world.shards.splice(i, 1);
        die(world, s.wall ? 'CAUGHT BY THE SURGE WALL' : 'SHATTERED BY A SHARD');
        return;
      }
      if (!s.grazed && d < GRAZE_RADIUS + s.r) {
        s.grazed = true;
        world.stats.grazes += 1;
        addScore(world, GRAZE_SCORE, s.x, s.y - 14, 'GRAZE');
        sfx.graze();
      }
    }
  }
}
