// Entities and spawn patterns: embers to harvest, shards to dodge, particles
// for feedback, and the four field patterns (rain / stream / spiral / surge)
// that make each wave read differently.

import {
  VIEW_W, VIEW_H, EMBER_RADIUS, EMBER_FALL_MIN, EMBER_FALL_MAX,
  SHARD_RADIUS, SHARD_FALL_MIN, SHARD_FALL_MAX, GOLDEN_CHANCE,
  SURGE_GAP_W, SURGE_WALL_SPEED,
} from './config.js';
import { range, int, pick } from './random.js';

export function makeEmber(rng, x, y, speedMul) {
  const golden = rng() < GOLDEN_CHANCE;
  return {
    kind: 'ember',
    x: x ?? range(rng, 30, VIEW_W - 30),
    y: y ?? range(rng, -40, -10),
    vx: range(rng, -18, 18),
    vy: range(rng, EMBER_FALL_MIN, EMBER_FALL_MAX) * (speedMul ?? 1),
    r: EMBER_RADIUS,
    golden,
    wobble: range(rng, 0, Math.PI * 2),
    wobbleSpeed: range(rng, 1.2, 2.6),
  };
}

export function makeShard(rng, x, y, speedMul) {
  return {
    kind: 'shard',
    x: x ?? range(rng, 30, VIEW_W - 30),
    y: y ?? range(rng, -60, -20),
    vx: range(rng, -30, 30),
    vy: range(rng, SHARD_FALL_MIN, SHARD_FALL_MAX) * (speedMul ?? 1),
    r: SHARD_RADIUS,
    spin: range(rng, -3, 3),
    angle: range(rng, 0, Math.PI * 2),
    grazed: false,
  };
}

export function makeParticle(x, y, color, speed, life, size) {
  const a = Math.random() * Math.PI * 2;
  const v = speed * (0.4 + Math.random() * 0.8);
  return {
    x, y, color,
    vx: Math.cos(a) * v,
    vy: Math.sin(a) * v,
    life, maxLife: life,
    size: size ?? 3,
  };
}

export function burst(particles, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    particles.push(makeParticle(x, y, color, speed, 0.5 + Math.random() * 0.5));
  }
}

// A floating score popup, e.g. "+25 SHATTER".
export function makePopup(x, y, text, color) {
  return { x, y, text, color, life: 1.1, maxLife: 1.1 };
}

// ---- spawn patterns ----
// Each pattern drops one "beat" of entities; the world calls the active
// pattern on its ember / shard timers.

export const patterns = {
  // Embers and shards fall anywhere, evenly.
  rain(rng, world, speedMul) {
    world.embers.push(makeEmber(rng, undefined, undefined, speedMul));
  },
  rainShard(rng, world, speedMul) {
    world.shards.push(makeShard(rng, undefined, undefined, speedMul));
  },

  // A vertical stream of embers slides across the field, shards flanking it.
  stream(rng, world, speedMul) {
    const cx = range(rng, 120, VIEW_W - 120);
    for (let i = 0; i < 3; i++) {
      world.embers.push(makeEmber(rng, cx + range(rng, -26, 26), -20 - i * 34, speedMul));
    }
    world.shards.push(makeShard(rng, cx + pick(rng, [-90, 90]), -30, speedMul));
  },

  // Embers arrive in a rotating spiral arm; shards ride the opposite arm.
  spiral(rng, world, speedMul) {
    world.spiralAngle += 0.55;
    const cx = VIEW_W / 2;
    const cy = -30;
    for (let i = 0; i < 2; i++) {
      const a = world.spiralAngle + i * Math.PI;
      world.embers.push(makeEmber(rng, cx + Math.cos(a) * 130, cy - i * 26, speedMul));
    }
    const b = world.spiralAngle + Math.PI;
    world.shards.push(makeShard(rng, cx + Math.cos(b) * 150, cy, speedMul));
  },

  // Surge: a wall of shards with exactly one gap. Spawns once per surge wave.
  // gapXOverride pins the gap (screenshot scenes); gameplay rolls it.
  surgeWall(rng, world, gapXOverride) {
    const gapX = gapXOverride ?? range(rng, 120, VIEW_W - 120);
    const step = 46;
    for (let x = 20; x < VIEW_W - 10; x += step) {
      if (Math.abs(x - gapX) < SURGE_GAP_W / 2) continue;
      world.shards.push({
        kind: 'shard',
        x, y: -30,
        vx: 0, vy: SURGE_WALL_SPEED,
        r: SHARD_RADIUS, spin: 0, angle: 0,
        grazed: false, wall: true,
      });
    }
    world.surgeGapX = gapX;
    world.surgeActive = true;
  },
};

// The drifting background stars: fixed per seed, drawn behind everything.
export function makeStars(rng, count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: range(rng, 0, VIEW_W),
      y: range(rng, 0, VIEW_H),
      r: range(rng, 0.6, 2.2),
      tw: range(rng, 0, Math.PI * 2),
      hue: pick(rng, ['#b48cff', '#59e3ff', '#ffb347', '#ffffff']),
    });
  }
  return stars;
}
