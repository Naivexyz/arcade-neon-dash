// Synthesised sound effects through WebAudio: no audio files, nothing to load.
// The context is created lazily on the first user gesture; headless runs and
// the self-test simply stay silent when no gesture ever arrives.

let ctx = null;
let master = null;
let unlocked = false;   // set only by a real user gesture (see unlockAudio)

function ensureCtx() {
  // Never create the context before a gesture: creating it suspended logs an
  // autoplay warning to the console on every sound, and headless runs never
  // gesture at all.
  if (!unlocked) return null;
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

// Unlock audio on the first key or pointer press.
export function unlockAudio() {
  unlocked = true;
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensureCtx();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

function noise(dur, vol, lowpass) {
  const c = ensureCtx();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

export const sfx = {
  collect(comboMult) {
    const base = 520 + Math.min(comboMult, 8) * 45;
    tone(base, 0.09, 'sine', 0.5, base * 1.6);
  },
  golden() {
    tone(880, 0.12, 'sine', 0.5, 1320);
    setTimeout(() => tone(1320, 0.16, 'sine', 0.4, 1760), 70);
  },
  graze() {
    tone(1400, 0.06, 'triangle', 0.35, 1900);
  },
  shatter() {
    noise(0.18, 0.6, 2400);
    tone(220, 0.14, 'square', 0.3, 60);
  },
  dash() {
    noise(0.16, 0.35, 3600);
    tone(300, 0.16, 'sawtooth', 0.22, 900);
  },
  death() {
    noise(0.5, 0.8, 900);
    tone(160, 0.5, 'sawtooth', 0.5, 40);
  },
  wave() {
    tone(392, 0.12, 'triangle', 0.45, 392);
    setTimeout(() => tone(523, 0.18, 'triangle', 0.45, 523), 110);
  },
  surge() {
    tone(110, 0.4, 'sawtooth', 0.5, 55);
    noise(0.3, 0.4, 1200);
  },
  gameover() {
    tone(330, 0.25, 'triangle', 0.5, 262);
    setTimeout(() => tone(262, 0.3, 'triangle', 0.5, 196), 220);
    setTimeout(() => tone(196, 0.5, 'triangle', 0.5, 131), 460);
  },
};
