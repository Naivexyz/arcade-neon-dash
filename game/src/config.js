// EMBERFIELD — Neon Harvest Arcade: every tuning constant and the wave table.
// One file, one job: if a number feels wrong, it changes here and nowhere else.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SHIP_RADIUS = 16;
export const SHIP_SPEED = 420;          // px per second, normal thrust
export const SHIP_ACCEL = 2600;         // px per second squared, toward target velocity
export const DASH_SPEED = 980;          // px per second while dashing
export const DASH_TIME = 0.22;          // seconds a dash lasts
export const DASH_COOLDOWN = 1.6;       // seconds before the next dash
export const DASH_SHATTER_RADIUS = 46;  // shards this close die to a dash

export const EMBER_RADIUS = 9;
export const EMBER_FALL_MIN = 70;
export const EMBER_FALL_MAX = 150;
export const EMBER_SCORE = 10;          // base points per ember, times the combo multiplier
export const EMBER_PER_WAVE = 20;       // embers collected to advance one wave
export const GOLDEN_CHANCE = 0.08;      // share of spawned embers that are golden
export const GOLDEN_SCORE = 50;
export const GOLDEN_WORTH = 1;          // golden embers still count as one ember toward the wave

export const SHARD_RADIUS = 15;
export const SHARD_FALL_MIN = 110;
export const SHARD_FALL_MAX = 220;
export const GRAZE_RADIUS = 34;         // shard this close without touching: a graze
export const GRAZE_SCORE = 15;
export const SHATTER_SCORE = 25;

export const COMBO_WINDOW = 3.0;        // seconds to keep the chain alive
export const COMBO_STEP = 4;            // chain length per multiplier step
export const COMBO_MAX = 8;

export const LIVES_START = 3;
export const INVULN_TIME = 1.6;         // seconds of mercy after a death
export const SHAKE_TIME = 0.45;         // seconds of screen shake on death
export const FLASH_TIME = 0.35;         // seconds of red flash on death
export const BANNER_TIME = 2.2;         // seconds a wave/death banner stays up

export const SURGE_EVERY = 5;           // every 5th wave throws a surge wall
export const SURGE_GAP_W = 150;         // the one gap in the surge wall, px wide
export const SURGE_WALL_SPEED = 60;     // px per second the wall drifts down
export const SURGE_BONUS = 100;         // points for clearing a surge wall

export const SELFTEST_SECONDS = 30;     // simulated seconds the ?selftest=1 run plays

// Wave table: index = wave - 1, clamped to the last row. Each row names the
// spawn pattern for the wave and how busy the field gets.
export const WAVES = [
  { pattern: 'rain',   emberEvery: 0.85, shardEvery: 2.40, speed: 1.00 },
  { pattern: 'rain',   emberEvery: 0.75, shardEvery: 2.00, speed: 1.06 },
  { pattern: 'stream', emberEvery: 0.68, shardEvery: 1.75, speed: 1.12 },
  { pattern: 'stream', emberEvery: 0.62, shardEvery: 1.55, speed: 1.18 },
  { pattern: 'surge',  emberEvery: 0.60, shardEvery: 1.45, speed: 1.22 },
  { pattern: 'spiral', emberEvery: 0.55, shardEvery: 1.35, speed: 1.28 },
  { pattern: 'spiral', emberEvery: 0.52, shardEvery: 1.22, speed: 1.34 },
  { pattern: 'stream', emberEvery: 0.48, shardEvery: 1.12, speed: 1.40 },
  { pattern: 'rain',   emberEvery: 0.46, shardEvery: 1.05, speed: 1.46 },
  { pattern: 'surge',  emberEvery: 0.44, shardEvery: 0.98, speed: 1.52 },
  { pattern: 'spiral', emberEvery: 0.42, shardEvery: 0.92, speed: 1.58 },
  { pattern: 'surge',  emberEvery: 0.40, shardEvery: 0.86, speed: 1.64 },
];

export function waveRow(wave) {
  return WAVES[Math.min(Math.max(wave, 1) - 1, WAVES.length - 1)];
}
