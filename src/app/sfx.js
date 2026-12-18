import { getState } from './state.js';

// Zero music, zero musical instruments, zero melodic chimes.
// Synthesizes only brief filtered noise mechanical/tactile UI clicks when enabled.
let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function playTactileClick(strength = 'soft') {
  if (!getState().sfxEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const dur = strength === 'confirm' ? 0.014 : 0.009;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.pow(1 - i / sampleCount, 2.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = strength === 'confirm' ? 1400 : 1900;
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.value = strength === 'confirm' ? 0.09 : 0.055;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  } catch {
    // Ignore audio context edge cases
  }
}
