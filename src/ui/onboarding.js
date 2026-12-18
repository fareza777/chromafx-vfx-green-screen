import { playTactileClick } from '../app/sfx.js';
import { triggerHaptic } from '../app/native.js';

const STEPS = [
  {
    badge: 'Step 1 of 3',
    title: 'Pick & Stack 3D VFX',
    desc: 'Browse 96 curated real-time 3D visual effects across Fire, Explosions, Lightning, Water, Smoke, Sci-Fi, and Particles. Stack dual-layer combos, switch camera rigs, and orbit smoothly with one finger.',
    visual: `<img class="hero-render" src="./gui/onboarding_studio.jpg" alt="ChromaFX 3D VFX Studio Console" />`,
  },
  {
    badge: 'Step 2 of 3',
    title: 'Pure Chroma & Live Preview',
    desc: 'Toggle instantly between pixel-exact Green Screen (#00FF00), Blue Screen (#0000FF), Pure Black (#000000), Studio Grid, or Live Scene Composite preview in 9:16 vertical, 16:9 widescreen, or 1:1 square.',
    visual: `
      <div style="display:flex;gap:12px;align-items:center;justify-content:center;width:100%;height:100%;background:radial-gradient(circle,#10251c,#070b12);">
        <div style="width:66px;height:108px;border-radius:12px;background:#00FF00;border:2.5px solid #fff;display:grid;place-items:center;box-shadow:0 8px 20px rgba(0,255,0,0.28);">
          <img src="./gui/icon_cat_fire.png" alt="Fire" style="width:44px;height:44px;" />
        </div>
        <div style="width:66px;height:108px;border-radius:12px;background:#0033FF;border:2.5px solid #fff;display:grid;place-items:center;box-shadow:0 8px 20px rgba(0,68,255,0.32);">
          <img src="./gui/icon_cat_lightning.png" alt="Lightning" style="width:44px;height:44px;" />
        </div>
        <div style="width:66px;height:108px;border-radius:12px;background:#05070B;border:2.5px solid #00ff73;display:grid;place-items:center;box-shadow:0 8px 20px rgba(0,255,115,0.26);">
          <img src="./gui/icon_cat_scifi.png" alt="Sci-Fi" style="width:44px;height:44px;" />
        </div>
      </div>
    `,
  },
  {
    badge: 'Step 3 of 3',
    title: 'Scrub, Capture & Export',
    desc: 'Scrub frame-by-frame on the timeline to freeze the exact peak impact, dial in custom color tint and intensity with tactile hardware faders, and export MP4/WebM clips, transparent PNG frames, or 4×4 sprite sheets straight to your gallery.',
    visual: `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;width:100%;height:100%;background:radial-gradient(circle,#122234,#070b12);">
        <img src="./gui/chromafx_hero_icon.jpg" alt="ChromaFX Export" style="width:94px;height:94px;border-radius:20px;border:2px solid #00ff73;box-shadow:0 10px 28px rgba(0,255,115,0.3);" />
        <div style="display:flex;gap:8px;">
          <span style="padding:5px 12px;border-radius:99px;background:#00c45e;color:#041f11;font-family:var(--font-display);font-size:13px;font-weight:800;">1080p 60fps</span>
          <span style="padding:5px 12px;border-radius:99px;background:#1e293b;color:#f8fafc;border:1px solid #475569;font-family:var(--font-display);font-size:13px;font-weight:800;">Alpha PNG</span>
          <span style="padding:5px 12px;border-radius:99px;background:#1e293b;color:#fbbf24;border:1px solid #b45309;font-family:var(--font-display);font-size:13px;font-weight:800;">4×4 Sheet</span>
        </div>
      </div>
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
        <div class="onboarding-card baked-modal">
          <div class="onboarding-visual">
            <span class="onboarding-step-badge">${step.badge}</span>
            ${step.visual}
          </div>
          <h2 class="onboarding-title">${step.title}</h2>
          <p class="onboarding-desc justified">${step.desc}</p>
          <div class="onboarding-dots">
            ${STEPS.map((_, i) => `<span class="onboarding-dot ${i === idx ? 'active' : ''}"></span>`).join('')}
          </div>
          <div class="onboarding-actions">
            <button type="button" class="btn-text" data-action="skip">Skip</button>
            <button type="button" class="baked-btn-primary" data-action="next">
              ${isLast ? 'Start Creating' : 'Next Step →'}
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
