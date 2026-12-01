// Rendering: the neon void, the ship, the HUD, the title and game-over
// screens. Every frame draws from the world only — no state lives here.
// HUD contract (criterion 1): score top centre, hearts top left, wave +
// ember progress top right, on every gameplay frame.

import {
  VIEW_W, VIEW_H, SHIP_RADIUS, EMBER_PER_WAVE, COMBO_WINDOW,
  DASH_COOLDOWN, LIVES_START,
} from './config.js';
import { comboMult } from './world.js';

const C = {
  bg0: '#0b0618',
  bg1: '#160a2e',
  amber: '#ffb347',
  gold: '#ffd34d',
  magenta: '#ff5d8f',
  cyan: '#59e3ff',
  violet: '#b48cff',
  white: '#f4f0ff',
  dim: '#8f86b8',
};

function fmtScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 10, size / 10);
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.bezierCurveTo(-6, -3, -11, 2, -5, 7);
  ctx.bezierCurveTo(-2, 9.5, 0, 10, 0, 10);
  ctx.bezierCurveTo(0, 10, 2, 9.5, 5, 7);
  ctx.bezierCurveTo(11, 2, 6, -3, 0, 3);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ff5d7e';
    ctx.shadowColor = '#ff5d7e';
    ctx.shadowBlur = 10;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,93,126,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, ship, invuln, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  const blink = invuln > 0 && Math.floor(time * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.35;
  // Engine glow.
  const glow = ctx.createRadialGradient(0, 14, 2, 0, 14, 26);
  glow.addColorStop(0, 'rgba(89,227,255,0.85)');
  glow.addColorStop(1, 'rgba(89,227,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 14, 26, 0, Math.PI * 2);
  ctx.fill();
  // Hull: a swept dart in cyan with a violet spine.
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 13);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fillStyle = '#59e3ff';
  ctx.shadowColor = '#59e3ff';
  ctx.shadowBlur = 16;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.closePath();
  ctx.fillStyle = '#b48cff';
  ctx.fill();
  // Cockpit ember.
  ctx.beginPath();
  ctx.arc(0, -4, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd34d';
  ctx.fill();
  ctx.restore();
}

function drawEmber(ctx, e, time) {
  const pulse = 1 + Math.sin(time * 5 + e.wobble) * 0.14;
  const r = e.r * pulse;
  ctx.save();
  ctx.translate(e.x, e.y);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 3.2);
  const core = e.golden ? C.gold : C.amber;
  glow.addColorStop(0, e.golden ? 'rgba(255,211,77,0.9)' : 'rgba(255,179,71,0.85)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Four-point star sparkle.
  ctx.fillStyle = core;
  ctx.shadowColor = core;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.5);
  ctx.quadraticCurveTo(r * 0.32, -r * 0.32, r * 1.5, 0);
  ctx.quadraticCurveTo(r * 0.32, r * 0.32, 0, r * 1.5);
  ctx.quadraticCurveTo(-r * 0.32, r * 0.32, -r * 1.5, 0);
  ctx.quadraticCurveTo(-r * 0.32, -r * 0.32, 0, -r * 1.5);
  ctx.fill();
  ctx.restore();
}

function drawShard(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.beginPath();
  const r = s.r;
  ctx.moveTo(0, -r * 1.25);
  ctx.lineTo(r * 0.95, -r * 0.35);
  ctx.lineTo(r * 0.6, r * 1.05);
  ctx.lineTo(-r * 0.75, r * 0.8);
  ctx.lineTo(-r * 1.05, -r * 0.7);
  ctx.closePath();
  ctx.fillStyle = '#d61f5c';
  ctx.strokeStyle = C.magenta;
  ctx.lineWidth = 2;
  ctx.shadowColor = C.magenta;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = '#ff9ebb';
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, C.bg0);
  g.addColorStop(0.55, C.bg1);
  g.addColorStop(1, '#0a0616');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Two soft nebulae: violet upper-left, teal lower-right.
  const n1 = ctx.createRadialGradient(300, 170, 10, 300, 170, 420);
  n1.addColorStop(0, 'rgba(120,70,220,0.28)');
  n1.addColorStop(1, 'rgba(120,70,220,0)');
  ctx.fillStyle = n1;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const n2 = ctx.createRadialGradient(1020, 560, 10, 1020, 560, 460);
  n2.addColorStop(0, 'rgba(40,180,200,0.20)');
  n2.addColorStop(1, 'rgba(40,180,200,0)');
  ctx.fillStyle = n2;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars.
  for (const s of world.stars) {
    const a = 0.45 + 0.4 * Math.sin(world.time * 1.4 + s.tw);
    ctx.globalAlpha = Math.max(0.08, a);
    ctx.fillStyle = s.hue;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  // Score, top centre.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = C.white;
  ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = C.amber;
  ctx.shadowBlur = 14;
  ctx.fillText(fmtScore(world.score), VIEW_W / 2, 52);
  ctx.shadowBlur = 0;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = C.dim;
  ctx.fillText('S C O R E', VIEW_W / 2, 74);
  // Combo, under the score, with its countdown bar. Only worth showing
  // once the multiplier actually pays (x2 and up).
  if (comboMult(world) >= 2) {
    const mult = comboMult(world);
    ctx.fillStyle = mult >= 6 ? C.gold : C.amber;
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO x${mult}`, VIEW_W / 2, 106);
    const bw = 120;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(VIEW_W / 2 - bw / 2, 114, bw, 5);
    ctx.fillStyle = mult >= 6 ? C.gold : C.amber;
    ctx.fillRect(VIEW_W / 2 - bw / 2, 114, bw * Math.max(0, world.comboTimer / COMBO_WINDOW), 5);
  }
  // Lives: hearts, top left.
  ctx.textAlign = 'left';
  for (let i = 0; i < LIVES_START; i++) {
    drawHeart(ctx, 34 + i * 34, 34, 22, i < world.lives);
  }
  ctx.fillStyle = C.dim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('LIVES', 28, 66);
  // Wave + ember progress, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = C.white;
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`WAVE ${world.wave}`, VIEW_W - 28, 44);
  const pw = 170;
  const px = VIEW_W - 28 - pw;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(px, 54, pw, 8);
  ctx.fillStyle = C.amber;
  ctx.fillRect(px, 54, pw * (world.embersInWave / EMBER_PER_WAVE), 8);
  ctx.fillStyle = C.dim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`EMBERS ${world.embersInWave}/${EMBER_PER_WAVE}`, VIEW_W - 28, 80);
  // Dash cooldown, bottom centre.
  const dw = 150;
  const dx = VIEW_W / 2 - dw / 2;
  const dy = VIEW_H - 26;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.dim;
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DASH [SPACE]', dx, dy - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(dx, dy, dw, 6);
  const ready = world.dashCooldown <= 0;
  ctx.fillStyle = ready ? C.cyan : 'rgba(89,227,255,0.45)';
  ctx.fillRect(dx, dy, dw * (ready ? 1 : 1 - world.dashCooldown / DASH_COOLDOWN), 6);
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (!world.banner || world.bannerTimer <= 0) return;
  const a = Math.min(1, world.bannerTimer / 0.4);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.white;
  ctx.font = '800 40px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = C.magenta;
  ctx.shadowBlur = 22;
  ctx.fillText(world.banner, VIEW_W / 2, 210);
  ctx.restore();
}

function drawPopups(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  for (const p of world.popups) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  // Title with ember glow.
  ctx.fillStyle = C.amber;
  ctx.font = '800 84px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = C.amber;
  ctx.shadowBlur = 34;
  ctx.fillText('EMBERFIELD', VIEW_W / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = C.cyan;
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('— NEON HARVEST ARCADE —', VIEW_W / 2, 232);
  ctx.fillStyle = C.white;
  ctx.font = '400 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Pilot your harvester through the neon void. Reap the embers. Dodge the shards.', VIEW_W / 2, 292);
  // The three rules.
  const rules = [
    ['1  HARVEST', 'Fly into amber embers — chain them for a combo up to x8.'],
    ['2  RISK PAYS', 'Graze a shard +15 · Dash through shards +25 · Golden ember +50.'],
    ['3  SURVIVE', 'Every 20 embers a new wave. Every 5th wave a surge wall with one gap. 3 lives.'],
  ];
  ctx.font = '400 19px "Segoe UI", system-ui, sans-serif';
  rules.forEach((r, i) => {
    const y = 360 + i * 44;
    ctx.fillStyle = C.amber;
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(r[0], 330, y);
    ctx.fillStyle = C.white;
    ctx.font = '400 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(r[1], 500, y);
  });
  // Controls.
  ctx.textAlign = 'center';
  ctx.fillStyle = C.dim;
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('ARROWS / WASD or MOUSE — steer    ·    SPACE / CLICK — dash    ·    R — restart', VIEW_W / 2, 530);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = C.white;
  ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO START', VIEW_W / 2, 590);
  ctx.globalAlpha = 1;
  if (world.best > 0) {
    ctx.fillStyle = C.dim;
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST  ${fmtScore(world.best)}`, VIEW_W / 2, 632);
  }
  ctx.restore();
}

function drawGameOver(ctx, world) {
  // Dim the field behind the panel; banners and popups are never drawn here,
  // so no stale WAVE text can bleed through the panel.
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,18,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 620;
  const ph = 480;
  const px = (VIEW_W - pw) / 2;
  const py = (VIEW_H - ph) / 2;
  ctx.fillStyle = '#150c2b';
  ctx.strokeStyle = C.magenta;
  ctx.lineWidth = 2;
  ctx.shadowColor = C.magenta;
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 18);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d7e';
  ctx.font = '800 46px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('HARVEST OVER', VIEW_W / 2, py + 64);
  ctx.fillStyle = C.dim;
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, py + 104);
  ctx.fillStyle = C.white;
  ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = C.amber;
  ctx.shadowBlur = 18;
  ctx.fillText(fmtScore(world.score), VIEW_W / 2, py + 164);
  ctx.shadowBlur = 0;
  if (world.newBest) {
    ctx.fillStyle = C.gold;
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('★ NEW BEST ★', VIEW_W / 2, py + 196);
  }
  const s = world.stats;
  const rows = [
    ['WAVE REACHED', String(world.wave)],
    ['EMBERS HARVESTED', String(s.embers)],
    ['GOLDEN EMBERS', String(s.goldens)],
    ['BEST COMBO', `x${s.bestCombo}`],
    ['GRAZES · SHATTERS', `${s.grazes} · ${s.shatters}`],
    ['DASHES · TIME', `${s.dashes} · ${Math.floor(s.timePlayed)}s`],
  ];
  ctx.textAlign = 'left';
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  rows.forEach((r, i) => {
    const y = py + 236 + i * 30;
    ctx.fillStyle = C.dim;
    ctx.fillText(r[0], px + 70, y);
    ctx.fillStyle = C.white;
    ctx.textAlign = 'right';
    ctx.fillText(r[1], px + pw - 70, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = C.white;
  ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS R TO HARVEST AGAIN', VIEW_W / 2, py + ph - 28);
  ctx.restore();
}

export function render(ctx, world) {
  ctx.save();
  // Screen shake on death.
  if (world.shake > 0) {
    const m = world.shake * 22;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawBackground(ctx, world);
  if (world.state === 'title') {
    // A quiet field drifts behind the title.
    for (const e of world.embers) drawEmber(ctx, e, world.time);
    drawTitle(ctx, world);
  } else {
    for (const e of world.embers) drawEmber(ctx, e, world.time);
    for (const s of world.shards) drawShard(ctx, s);
    drawParticles(ctx, world);
    if (world.state === 'play') drawShip(ctx, world.ship, world.invuln, world.time);
    drawPopups(ctx, world);
    drawHud(ctx, world);
    if (world.state === 'play') drawBanner(ctx, world);
    if (world.state === 'over') drawGameOver(ctx, world);
  }
  ctx.restore();
  // Red flash on death, over everything.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,30,60,${Math.min(0.4, world.flash * 1.2)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
