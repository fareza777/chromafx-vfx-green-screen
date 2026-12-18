import { playTactileClick } from '../app/sfx.js';
import { triggerHaptic } from '../app/native.js';

const STEPS = [
  {
    badge: 'Step 1 of 3',
    title: 'Pick a 3D VFX Preset',
    desc: 'Browse 96 curated real-time 3D visual effects across Fire, Explosions, Lightning, Water, Smoke, Sci-Fi, and Particles. Orbit with one finger and pinch to frame the exact camera angle your video edit needs.',
    svg: `
      <svg width="160" height="110" viewBox="0 0 160 110" fill="none">
        <rect x="18" y="16" width="124" height="78" rx="14" stroke="#00FF6A" stroke-opacity="0.45" stroke-width="2"/>
        <polygon points="80,26 112,44 112,72 80,90 48,72 48,44" fill="#00FF6A" fill-opacity="0.14" stroke="#00FF6A" stroke-width="2.5"/>
        <path d="M80 34 L86 52 L104 58 L86 64 L80 82 L74 64 L56 58 L74 52 Z" fill="#FFD166"/>
        <circle cx="80" cy="58" r="5" fill="#FFFFFF"/>
      </svg>
    `,
  },
  {
    badge: 'Step 2 of 3',
    title: 'Choose Green, Blue, or Black',
    desc: 'Switch instantly between pure Green Screen (#00FF00), Blue Screen (#0000FF), Pure Black (#000000) for Screen or Lighten blend modes, and a Studio Grid. Frame cleanly in 9:16 vertical, 16:9 widescreen, or 1:1 square.',
    svg: `
      <svg width="176" height="110" viewBox="0 0 176 110" fill="none">
        <rect x="14" y="20" width="44" height="70" rx="10" fill="#00FF00" stroke="#FFFFFF" stroke-width="2"/>
        <rect x="66" y="20" width="44" height="70" rx="10" fill="#0044FF" stroke="#FFFFFF" stroke-width="2"/>
        <rect x="118" y="20" width="44" height="70" rx="10" fill="#05070B" stroke="#00FF6A" stroke-width="2"/>
        <circle cx="36" cy="55" r="10" fill="#FF9E2C"/>
        <circle cx="88" cy="55" r="10" fill="#FF9E2C"/>
        <circle cx="140" cy="55" r="10" fill="#00E5FF"/>
      </svg>
    `,
  },
  {
    badge: 'Step 3 of 3',
    title: 'Export Straight to Gallery',
    desc: 'Customize color tint, speed, scale, and intensity with responsive touch sliders, then export smooth MP4/WebM video clips, transparent PNG frames, or 4×4 sprite sheets directly to your device gallery in seconds.',
    svg: `
      <svg width="160" height="110" viewBox="0 0 160 110" fill="none">
        <rect x="34" y="18" width="92" height="62" rx="12" fill="#0F1D2B" stroke="#00E5FF" stroke-width="2.5"/>
        <path d="M80 32 V62 M68 50 L80 62 L92 50" stroke="#00FF6A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="44" y="88" width="72" height="8" rx="4" fill="#00FF6A"/>
      </svg>
    `,
  },
];

export function showOnboarding(container) {
  return new Promise((resolve) => {
    let idx = 0;
    const wrap = document.createElement('div');
    wrap.className = 'onboarding-backdrop';
    container.appendChild(wrap);

    function finish() {
      playTactileClick('confirm');
      triggerHaptic('medium');
      wrap.remove();
      resolve();
    }

    function render() {
      const step = STEPS[idx];
      const isLast = idx === STEPS.length - 1;
      wrap.innerHTML = `
        <div class="onboarding-card">
          <div class="onboarding-visual">
            <span class="onboarding-step-badge">${step.badge}</span>
            ${step.svg}
          </div>
          <h2 class="onboarding-title">${step.title}</h2>
          <p class="onboarding-desc justified">${step.desc}</p>
          <div class="onboarding-dots">
            ${STEPS.map((_, i) => `<span class="onboarding-dot ${i === idx ? 'active' : ''}"></span>`).join('')}
          </div>
          <div class="onboarding-actions">
            <button type="button" class="btn-text" data-action="skip">Skip</button>
            <button type="button" class="btn-primary" data-action="next">
              ${isLast ? 'Start Creating' : 'Next'}
            </button>
          </div>
        </div>
      `;

      wrap.querySelector('[data-action="skip"]').addEventListener('click', finish);
      wrap.querySelector('[data-action="next"]').addEventListener('click', () => {
        playTactileClick();
        triggerHaptic('light');
        if (isLast) finish();
        else {
          idx += 1;
          render();
        }
      });
    }

    render();
  });
}
