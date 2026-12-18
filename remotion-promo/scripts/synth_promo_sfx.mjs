// Synthesizes a 100% Non-Musical Cinematic Foley & Filtered-Noise SFX Track (48 kHz Stereo WAV)
// ZERO music, ZERO musical instruments, ZERO pitched melody/chords — pure air whooshes,
// pressure thumps, electrostatic crackles, and tactile mechanical shutter clicks synced to Remotion cuts.
import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 48000;
const DURATION_SEC = 22.0; // 660 frames @ 30 fps
const NUM_SAMPLES = Math.floor(SAMPLE_RATE * DURATION_SEC);
const left = new Float32Array(NUM_SAMPLES);
const right = new Float32Array(NUM_SAMPLES);

// Deterministic PRNG for reproducible studio SFX
let seed = 7772026;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function addWhoosh(startSec, durSec, gain = 0.28, pan = 0) {
  const s0 = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  let lp1 = 0, lp2 = 0;
  const gL = gain * Math.cos((pan + 1) * Math.PI * 0.25);
  const gR = gain * Math.sin((pan + 1) * Math.PI * 0.25);

  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= NUM_SAMPLES) continue;
    const u = i / len;
    const env = Math.sin(Math.PI * u) ** 1.6;
    // Swept low-pass filtered white noise (pure air rush, no pitch)
    const cutoff = 0.015 + 0.16 * Math.sin(Math.PI * u) ** 2;
    const n = rand();
    lp1 += cutoff * (n - lp1);
    lp2 += cutoff * (lp1 - lp2);
    const val = lp2 * env;
    left[idx] += val * gL;
    right[idx] += val * gR;
  }
}

function addImpactThump(startSec, durSec = 0.38, gain = 0.48) {
  const s0 = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= NUM_SAMPLES) continue;
    const u = i / len;
    const env = Math.exp(-u * 7.5);
    const n = rand();
    // Heavy low-passed kinetic air burst (no musical tone)
    lp += (0.008 + 0.025 * Math.exp(-u * 12)) * (n - lp);
    const punch = lp * 3.8 * env;
    left[idx] += punch * gain;
    right[idx] += punch * gain;
  }
}

function addElectricCrackle(startSec, durSec = 0.32, gain = 0.24) {
  const s0 = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= NUM_SAMPLES) continue;
    const u = i / len;
    const burst = Math.abs(rand()) > 0.92 ? 1.0 : 0.18;
    const n = rand();
    const hp = n - prev * 0.88;
    prev = n;
    const env = Math.sin(Math.PI * u) * burst;
    const v = hp * env * gain;
    left[idx] += v * (0.85 + 0.15 * rand());
    right[idx] += v * (0.85 + 0.15 * rand());
  }
}

function addShutterClick(startSec, gain = 0.32) {
  const s0 = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(0.022 * SAMPLE_RATE);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= NUM_SAMPLES) continue;
    const u = i / len;
    const env = Math.pow(1 - u, 3.0);
    const n = rand();
    const hp = n - prev * 0.65;
    prev = n;
    left[idx] += hp * env * gain;
    right[idx] += hp * env * gain;
  }
}

// Frame-accurate SFX cue sheet synced to 660-frame (22s @ 30fps) Remotion promo
// Scene 1: Hook (0.0s - 3.0s)
addWhoosh(0.05, 0.55, 0.30, -0.2);
addImpactThump(0.55, 0.42, 0.52);
addElectricCrackle(1.45, 0.45, 0.25);
addImpactThump(1.55, 0.40, 0.50);

// Scene 2: Chroma Modes Switcher (3.0s - 6.8s)
addWhoosh(2.85, 0.45, 0.30, 0.25);
addShutterClick(3.85, 0.32); // Green
addShutterClick(4.70, 0.32); // Blue
addShutterClick(5.55, 0.32); // Black
addWhoosh(6.15, 0.40, 0.26, -0.2); // Live Scene

// Scene 3: 96 Clean 3D VFX Montage (6.8s - 11.2s)
addImpactThump(6.80, 0.36, 0.46);
addWhoosh(7.85, 0.30, 0.24, 0.3);
addElectricCrackle(8.60, 0.36, 0.26);
addWhoosh(9.50, 0.32, 0.24, -0.3);
addImpactThump(10.30, 0.34, 0.42);

// Scene 4: Pro Studio Controls — Combo, Camera Rig, Timeline Scrub (11.2s - 14.8s)
addWhoosh(11.15, 0.45, 0.30, 0.0);
addShutterClick(12.20, 0.30);
addShutterClick(13.10, 0.30);
addWhoosh(13.90, 0.40, 0.26, 0.2);

// Scene 5: 1-Tap 1080p 60fps Export Payoff (14.8s - 18.0s)
addImpactThump(14.80, 0.35, 0.44);
addShutterClick(16.60, 0.38); // Export complete click
addWhoosh(17.65, 0.45, 0.28, 0.0);

// Scene 6: CTA + F7 Developer Closer (18.0s - 22.0s)
addImpactThump(18.00, 0.40, 0.42);
// Last 4s F7 Developer ident stays cleanly silent per F7 silent brand rules

// Soft limiter + 16-bit PCM WAV writer
const byteLength = 44 + NUM_SAMPLES * 4;
const buf = Buffer.alloc(byteLength);
buf.write('RIFF', 0);
buf.writeUInt32LE(byteLength - 8, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); // PCM
buf.writeUInt16LE(2, 22); // Stereo
buf.writeUInt32LE(SAMPLE_RATE, 24);
buf.writeUInt32LE(SAMPLE_RATE * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(NUM_SAMPLES * 4, 40);

let offset = 44;
for (let i = 0; i < NUM_SAMPLES; i++) {
  const l = Math.tanh(left[i] * 0.92);
  const r = Math.tanh(right[i] * 0.92);
  buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), offset);
  buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), offset + 2);
  offset += 4;
}

const outPath = path.resolve('c:/VFX Green Screen/remotion-promo/public/sfx/promo_sfx.wav');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, buf);
console.log('Synthesized non-musical cinematic SFX WAV:', outPath, (buf.length / 1024).toFixed(1), 'KB');
