import { CURATED_PRESETS, PRESET_CATEGORIES, filterPresets, getPresetById } from '../catalog/curatedPresets.js';
import { ASPECT_RATIOS, BG_MODES, CAMERA_RIGS, createChromaStage } from '../engine/chromaStage.js';
import { exportPngFrame, exportSpriteSheet, exportVideoClip } from '../engine/exportEngine.js';
import { getState, updateState } from '../app/state.js';
import { canClaimDailyReward, evaluateAchievements, recordCompletedExport } from '../app/rewards.js';
import { isProUnlocked, maybeShowPostExportInterstitial, showOptInRewardedAd } from '../app/monetization.js';
import { saveExportToDevice, shareExportedFile, triggerHaptic } from '../app/native.js';
import { playTactileClick } from '../app/sfx.js';
import {
  openAchievementsModal,
  openRemoveAdsModal,
  openRewardsModal,
  openSettingsModal,
  showToast,
} from './modals.js';

const CATEGORY_ICONS = {
  fire: './gui/icon_cat_fire.png',
  explosions: './gui/icon_cat_explosions.png',
  lightning: './gui/icon_cat_lightning.png',
  water: './gui/icon_cat_water.png',
  smoke: './gui/icon_cat_smoke.png',
  scifi: './gui/icon_cat_scifi.png',
  particles: './gui/icon_cat_particles.png',
};

const COMBO_LAYER_PICKS = [
  { id: 70, tag: 'Sparks', label: 'Shower of Sparks' },
  { id: 209, tag: 'Sparks', label: 'Anvil Sparks' },
  { id: 1305, tag: 'Smoke', label: 'Dense Ground Smoke' },
  { id: 425, tag: 'Ash', label: 'Volcanic Ash' },
  { id: 4802, tag: 'EMP', label: 'EMP Shockwave' },
  { id: 4789, tag: 'Electric', label: 'Electric Helix' },
  { id: 693, tag: 'Stars', label: 'Stardust Burst' },
  { id: 52, tag: 'Rain', label: 'Heavy Downpour' },
  { id: 57, tag: 'Snow', label: 'Light Snowfall' },
  { id: 101, tag: 'Wind', label: 'Wind Ribbons' },
  { id: 134, tag: 'Action', label: 'Speed Lines' },
  { id: 4517, tag: 'Sci-Fi', label: 'Energy Torus' },
];

const TINT_SWATCHES = [
  { label: 'Original', hex: '' },
  { label: 'Solar Orange', hex: '#FF6B1A' },
  { label: 'Electric Cyan', hex: '#00E5FF' },
  { label: 'Emerald', hex: '#00E676' },
  { label: 'Plasma Violet', hex: '#A855F7' },
  { label: 'Crimson', hex: '#FF2E54' },
  { label: 'Gold', hex: '#FFD166' },
];

const DRAWER_TITLES = {
  presets: '3D VFX Presets (96)',
  customize: 'Studio & Camera Rig',
  combo: 'Dual-Layer Combo FX',
  export: 'Export to Gallery',
};

export function mountStudio(container, { onThemeChange, onReplayOnboarding }) {
  const initialState = getState();
  const initialPreset = getPresetById(initialState.lastPresetId);

  container.innerHTML = `
    <div class="studio-shell" data-studio-shell>
      <main class="hero-stage" data-hero-stage>
        <!-- Full-Screen Hero 3D VFX Canvas with Slim Blender-Baked Bezel -->
        <div class="canvas-bezel-wrap">
          <div class="canvas-bezel-overlay" aria-hidden="true"></div>
          <div class="canvas-frame" data-canvas-frame>
            <canvas data-vfx-canvas></canvas>
            <div class="safe-guides-overlay" data-safe-guides>
              <div class="safe-guides-crosshair"></div>
            </div>
          </div>
        </div>

        <!-- Floating Top Capsule Header with 1-Tap Prev/Next VFX Stepper -->
        <header class="hud-top-overlay">
          <div class="brand-stepper-wrap">
            <button type="button" class="stepper-arrow-btn" data-prev-fx aria-label="Previous VFX">‹</button>
            <button type="button" class="floating-brand-chip" data-open-presets-quick title="Switch VFX Preset">
              <img src="./gui/chromafx_hero_icon.jpg" alt="ChromaFX" />
              <div class="floating-brand-text">
                <span class="floating-brand-title" data-active-name>${initialPreset.title}</span>
                <span class="floating-brand-sub">Switch VFX ▾</span>
              </div>
            </button>
            <button type="button" class="stepper-arrow-btn" data-next-fx aria-label="Next VFX">›</button>
          </div>

          <div class="hud-top-right">
            <button type="button" class="credit-chip" data-open-pro title="HD Credits & Remove Ads"></button>
            <button type="button" class="hud-circle-btn" data-open-rewards aria-label="Daily Rewards" title="Daily Rewards">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>
              <span class="badge-dot" data-daily-dot style="display:none;"></span>
            </button>
            <button type="button" class="hud-circle-btn" data-open-settings aria-label="Settings" title="Settings & Achievements">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
          </div>
        </header>

        <!-- Floating Aspect Ratio Capsule -->
        <div class="hud-aspect-pill" data-aspect-group>
          <button type="button" class="seg-btn" data-aspect="9:16">9:16</button>
          <button type="button" class="seg-btn" data-aspect="16:9">16:9</button>
          <button type="button" class="seg-btn" data-aspect="1:1">1:1</button>
        </div>

        <!-- Slim Right-Edge Quick Studio Rail (Crisp Monochrome SVGs) -->
        <div class="hud-right-rail">
          <button type="button" class="hud-circle-btn" data-replay-fx aria-label="Replay FX" title="Replay / Trigger FX">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          </button>
          <button type="button" class="hud-circle-btn" data-toggle-play aria-label="Play or Pause" title="Play / Pause">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
          </button>
          <button type="button" class="hud-circle-btn" data-toggle-guides aria-label="Safe Guides" title="Safe Frame Guides">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/></svg>
          </button>
          <button type="button" class="hud-circle-btn" data-toggle-fav aria-label="Favorite" title="Favorite">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          </button>
          <button type="button" class="hud-circle-btn" data-open-ach aria-label="Achievements" title="Achievements">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
          </button>
          <button type="button" class="hud-circle-btn" data-toggle-clean aria-label="Clean Fullscreen" title="Clean Fullscreen Preview">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>

        <!-- Floating Bottom Timeline + 1-Tap Background Switcher -->
        <div class="hud-bottom-controls">
          <div class="timeline-capsule">
            <span class="fps-pill" data-fps-pill>60 FPS</span>
            <input type="range" class="baked-fader" min="0" max="1" step="0.004" value="0" data-timeline-scrub aria-label="Timeline scrubber" />
            <span class="timeline-readout" data-time-readout>0.0 / 4.6s</span>
          </div>

          <div class="bg-switcher-bar" data-bg-bar>
            <button type="button" class="bg-chip" data-bg="green">
              <span class="bg-swatch" style="background:#00FF00;"></span>Green
            </button>
            <button type="button" class="bg-chip" data-bg="blue">
              <span class="bg-swatch" style="background:#0000FF;"></span>Blue
            </button>
            <button type="button" class="bg-chip" data-bg="black">
              <span class="bg-swatch" style="background:#000000;"></span>Black
            </button>
            <button type="button" class="bg-chip" data-bg="studio">
              <span class="bg-swatch studio"></span>Grid
            </button>
            <button type="button" class="bg-chip" data-bg="scene">
              <span class="bg-swatch scene"></span>Scene
            </button>
          </div>
        </div>
      </main>

      <!-- Collapsible Blender-Baked Slide-Up Drawer -->
      <div class="drawer-scrim" data-drawer-scrim></div>
      <section class="studio-drawer baked-sheet" data-studio-drawer aria-hidden="true">
        <div class="drawer-header">
          <span class="drawer-title" data-drawer-title>3D VFX Presets</span>
          <button type="button" class="drawer-done-btn" data-drawer-close>Done ✕</button>
        </div>
        <div class="sheet-body" data-sheet-body></div>
      </section>

      <!-- Slim Blender-Baked Bottom Action Dock (Always Visible — Keeps VFX Huge!) -->
      <nav class="bottom-dock" aria-label="Studio tools">
        <div class="dock-tabs">
          <button type="button" class="sheet-tab" data-tab="presets">Presets</button>
          <button type="button" class="sheet-tab" data-tab="customize">Studio</button>
          <button type="button" class="sheet-tab" data-tab="combo">Combo<span class="combo-pip" data-combo-pip style="display:none;">+2</span></button>
          <button type="button" class="sheet-tab export-cta" data-tab="export">Export</button>
        </div>
      </nav>
    </div>
  `;

  const shellEl = container.querySelector('[data-studio-shell]');
  const heroStage = container.querySelector('[data-hero-stage]');
  const canvasFrame = container.querySelector('[data-canvas-frame]');
  const canvas = container.querySelector('[data-vfx-canvas]');
  const safeGuidesEl = container.querySelector('[data-safe-guides]');
  const drawerEl = container.querySelector('[data-studio-drawer]');
  const drawerScrim = container.querySelector('[data-drawer-scrim]');
  const drawerTitleEl = container.querySelector('[data-drawer-title]');
  const sheetBody = container.querySelector('[data-sheet-body]');
  const activeNameEl = container.querySelector('[data-active-name]');
  const comboPipEl = container.querySelector('[data-combo-pip]');
  const creditChip = container.querySelector('[data-open-pro]');
  const dailyDot = container.querySelector('[data-daily-dot]');
  const playBtn = container.querySelector('[data-toggle-play]');
  const guidesBtn = container.querySelector('[data-toggle-guides]');
  const cleanBtn = container.querySelector('[data-toggle-clean]');
  const favBtn = container.querySelector('[data-toggle-fav]');
  const timelineScrub = container.querySelector('[data-timeline-scrub]');
  const timeReadout = container.querySelector('[data-time-readout]');
  const fpsPill = container.querySelector('[data-fps-pill]');

  const stage = createChromaStage(canvas, initialPreset, {
    tintHex: '',
    tintStrength: 0,
    speed: 1,
    scale: 1,
    intensity: 1,
    cameraAngle: 0,
    offsetX: 0,
    offsetY: 0,
  });
  stage.setQuality(initialState.quality);
  stage.setBackground(initialState.bgMode);
  stage.setAspect(initialState.aspectMode);

  // Drawer starts CLOSED so the 3D VFX is full-screen hero immediately!
  let openTab = null; // null | 'presets' | 'customize' | 'combo' | 'export'
  let browseCategory = 'all';
  let browseMode = 'catalog';
  let searchQuery = '';
  let exportHd = false;
  let exportDurationSec = 0;
  let pngTransparent = true;
  let guidesVisible = false;
  let cleanView = false;
  let scrubbing = false;
  let exporting = false;
  let lastSavedExport = null;

  stage.onTime((t, span) => {
    if (!scrubbing && span > 0) {
      timelineScrub.value = String(Math.min(1, t / span));
    }
    timeReadout.textContent = `${t.toFixed(1)} / ${span.toFixed(1)}s`;
  });

  let lastFpsPaint = 0;
  stage.onFps((fps) => {
    const now = performance.now();
    if (now - lastFpsPaint > 450) {
      lastFpsPaint = now;
      fpsPill.textContent = `${Math.min(60, Math.max(15, fps))} FPS`;
    }
  });

  function fitCanvasFrame() {
    // Maximize the 3D VFX viewport across the FULL hero stage!
    const availW = Math.max(180, heroStage.clientWidth - 16);
    const availH = Math.max(240, heroStage.clientHeight - 16);
    const aspectKey = stage.getAspect();
    const ratio = (ASPECT_RATIOS[aspectKey] || ASPECT_RATIOS['9:16']).ratio;

    let w = availW;
    let h = w / ratio;
    if (h > availH) {
      h = availH;
      w = h * ratio;
    }

    canvasFrame.style.width = `${Math.round(w)}px`;
    canvasFrame.style.height = `${Math.round(h)}px`;

    const bgMode = stage.getBackground();
    const bgInfo = BG_MODES[bgMode] || BG_MODES.green;
    canvasFrame.classList.toggle('scene-composite', Boolean(bgInfo.isSceneComposite));
    canvasFrame.style.backgroundColor = bgInfo.isSceneComposite ? '#0b0e14' : bgInfo.hex;
    stage.resize();
  }

  function setDrawerTab(tabOrNull) {
    openTab = tabOrNull;
    const isOpen = Boolean(openTab);
    drawerEl.classList.toggle('open', isOpen);
    drawerScrim.classList.toggle('open', isOpen);
    drawerEl.setAttribute('aria-hidden', String(!isOpen));

    container.querySelectorAll('[data-tab]').forEach((btn) => {
      const key = btn.dataset.tab;
      btn.classList.toggle('active', key === openTab);
    });

    if (isOpen) {
      drawerTitleEl.textContent = DRAWER_TITLES[openTab] || 'Studio';
      renderSheet();
    }
  }

  function refreshTopChrome() {
    const s = getState();
    const pro = isProUnlocked();
    creditChip.className = `credit-chip ${pro ? 'pro' : ''}`;
    creditChip.textContent = pro ? 'PRO · ∞' : `★ ${s.hdCredits} HD`;
    dailyDot.style.display = canClaimDailyReward() ? 'block' : 'none';

    const cur = stage.getPreset();
    const sec = stage.getSecondaryPreset();
    activeNameEl.textContent = sec ? `${cur.title} + ${sec.title}` : cur.title;
    if (comboPipEl) comboPipEl.style.display = sec ? 'inline-flex' : 'none';

    const isFav = s.favoriteIds.includes(cur.id);
    favBtn.classList.toggle('fav-on', isFav);
    favBtn.innerHTML = isFav
      ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`
      : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;

    container.querySelectorAll('[data-aspect]').forEach((b) => {
      b.classList.toggle('active', b.dataset.aspect === stage.getAspect());
    });
    container.querySelectorAll('[data-bg]').forEach((b) => {
      b.classList.toggle('active', b.dataset.bg === stage.getBackground());
    });
  }

  function selectPreset(preset, customParams = null) {
    const params = customParams || {
      tintHex: '',
      tintStrength: 0,
      speed: 1,
      scale: 1,
      intensity: 1,
      cameraAngle: 0,
      offsetX: 0,
      offsetY: 0,
    };
    stage.loadEffect(preset, params, true);
    if (customParams?.cameraAngle !== undefined) {
      stage.setCameraAngle(customParams.cameraAngle);
    }
    updateState({ lastPresetId: preset.id });
    refreshTopChrome();
    if (openTab === 'presets') renderPresetsTab();
  }

  function renderPresetsTab() {
    const s = getState();
    const list =
      browseMode === 'saved'
        ? []
        : filterPresets({
            category: browseCategory,
            query: searchQuery,
            favoritesOnly: browseMode === 'favorites',
            favoriteIds: s.favoriteIds,
          });
    const curId = stage.getPreset().id;

    sheetBody.innerHTML = `
      <div class="preset-controls">
        <input type="search" class="search-input" data-search placeholder="Search 96 3D VFX (fire, lightning, rift…)" value="${searchQuery.replace(/"/g, '&quot;')}" />
        <div class="cat-strip">
          ${PRESET_CATEGORIES.map((c) => `
            <button type="button" class="cat-pill ${browseMode === 'catalog' && browseCategory === c.id ? 'active' : ''}" data-cat="${c.id}">
              ${CATEGORY_ICONS[c.id] ? `<img src="${CATEGORY_ICONS[c.id]}" alt="" />` : ''}
              <span>${c.label}</span>
            </button>
          `).join('')}
          <button type="button" class="cat-pill ${browseMode === 'favorites' ? 'active' : ''}" data-mode="favorites">♥ Favs</button>
          <button type="button" class="cat-pill ${browseMode === 'saved' ? 'active' : ''}" data-mode="saved">Saved (${s.customPresets.length})</button>
        </div>
      </div>

      ${browseMode === 'saved' ? renderSavedCustomCards(s.customPresets) : `
        <div class="preset-grid">
          ${list.length ? list.map((p) => `
            <button type="button" class="preset-card baked-card ${p.id === curId ? 'active' : ''}" data-preset-id="${p.id}">
              <div class="preset-card-head">
                <span class="palette-dots">
                  ${p.colors.map((hex) => `<span class="palette-dot" style="background:${hex};"></span>`).join('')}
                </span>
                <span class="preset-tag">${p.loop ? 'Loop' : `${p.duration.toFixed(1)}s`}</span>
              </div>
              <span class="preset-title">${p.title}</span>
              <span class="preset-desc">${p.description}</span>
            </button>
          `).join('') : `<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);font-size:14.5px;padding:18px 0;">No presets match your filter.</p>`}
        </div>
      `}
    `;

    const searchInput = sheetBody.querySelector('[data-search]');
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      if (browseMode === 'saved') browseMode = 'catalog';
      renderPresetsTab();
      const restored = sheetBody.querySelector('[data-search]');
      restored?.focus();
      restored?.setSelectionRange(searchQuery.length, searchQuery.length);
    });

    sheetBody.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick();
        browseMode = 'catalog';
        browseCategory = btn.dataset.cat;
        renderPresetsTab();
      });
    });

    sheetBody.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick();
        browseMode = btn.dataset.mode;
        renderPresetsTab();
      });
    });

    sheetBody.querySelectorAll('[data-preset-id]').forEach((card) => {
      card.addEventListener('click', () => {
        playTactileClick();
        triggerHaptic('light');
        selectPreset(getPresetById(card.dataset.presetId));
      });
    });

    sheetBody.querySelectorAll('[data-custom-uid]').forEach((card) => {
      card.addEventListener('click', () => {
        playTactileClick();
        const item = getState().customPresets.find((x) => x.uid === card.dataset.customUid);
        if (item) {
          selectPreset(getPresetById(item.presetId), item.params);
          showToast(`Loaded "${item.name}"`);
        }
      });
    });
  }

  function renderSavedCustomCards(items) {
    if (!items.length) {
      return `<p class="justified" style="color:var(--text-secondary);font-size:14.5px;padding:14px 6px;">No custom recipes saved yet. Open the Studio tab to tune tint, camera rig, speed, and scale, then tap Save Recipe.</p>`;
    }
    return `
      <div class="preset-grid">
        ${items.map((item) => {
          const base = getPresetById(item.presetId);
          return `
            <button type="button" class="preset-card baked-card" data-custom-uid="${item.uid}">
              <div class="preset-card-head">
                <span class="palette-dots">
                  <span class="palette-dot" style="background:${item.params.tintHex || base.colors[1]};"></span>
                </span>
                <span class="preset-tag">${item.params.speed.toFixed(1)}×</span>
              </div>
              <span class="preset-title">${item.name}</span>
              <span class="preset-desc">Based on ${base.title}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderCustomizeTab() {
    const p = stage.getParams();
    const activeRig = stage.getCameraRig();
    const orbiting = stage.isAutoOrbit();

    sheetBody.innerHTML = `
      <div class="custom-stack">
        <div class="slider-row">
          <div class="slider-head"><span>Camera Rig & 360° Orbit</span><span class="slider-val">${orbiting ? 'Auto-Orbit ON' : activeRig.toUpperCase()}</span></div>
          <div class="rig-bar">
            ${Object.entries(CAMERA_RIGS).map(([k, r]) => `
              <button type="button" class="rig-btn ${activeRig === k && !orbiting ? 'active' : ''}" data-rig="${k}">${r.label}</button>
            `).join('')}
            <button type="button" class="rig-btn ${orbiting ? 'active' : ''}" data-toggle-orbit>360°</button>
          </div>
        </div>

        <div class="tint-row">
          <span style="font-family:var(--font-display);font-size:14.5px;font-weight:800;">Color Tint</span>
          <div class="tint-swatches">
            ${TINT_SWATCHES.map((sw) => `
              <button
                type="button"
                class="tint-dot ${sw.hex === '' ? 'original' : ''} ${p.tintHex === sw.hex ? 'active' : ''}"
                style="${sw.hex ? `background:${sw.hex};` : ''}"
                data-tint="${sw.hex}"
                title="${sw.label}"
                aria-label="${sw.label}"
              ></button>
            `).join('')}
          </div>
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Tint Strength</span><span class="slider-val" data-val-tint>${Math.round((p.tintStrength || 0) * 100)}%</span></div>
          <input type="range" class="baked-fader" min="0" max="1" step="0.05" value="${p.tintStrength || 0}" data-slider="tintStrength" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Playback Speed</span><span class="slider-val" data-val-speed>${p.speed.toFixed(2)}×</span></div>
          <input type="range" class="baked-fader" min="0.25" max="2.5" step="0.05" value="${p.speed}" data-slider="speed" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Effect Scale</span><span class="slider-val" data-val-scale>${Math.round(p.scale * 100)}%</span></div>
          <input type="range" class="baked-fader" min="0.45" max="2.2" step="0.05" value="${p.scale}" data-slider="scale" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Glow Intensity</span><span class="slider-val" data-val-intensity>${Math.round(p.intensity * 100)}%</span></div>
          <input type="range" class="baked-fader" min="0.4" max="1.9" step="0.05" value="${p.intensity}" data-slider="intensity" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Camera Angle</span><span class="slider-val" data-val-angle>${Math.round(p.cameraAngle)}°</span></div>
          <input type="range" class="baked-fader" min="-180" max="180" step="3" value="${p.cameraAngle}" data-slider="cameraAngle" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Vertical Position (Y)</span><span class="slider-val" data-val-oy>${(p.offsetY || 0).toFixed(1)}</span></div>
          <input type="range" class="baked-fader" min="-2.5" max="3.0" step="0.1" value="${p.offsetY || 0}" data-slider="offsetY" />
        </div>

        <div class="custom-actions">
          <button type="button" class="baked-btn-secondary" data-reset-custom>Reset</button>
          <button type="button" class="baked-btn-primary" data-save-custom>Save Recipe</button>
        </div>
      </div>
    `;

    sheetBody.querySelectorAll('[data-rig]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick();
        stage.setAutoOrbit(false);
        stage.applyCameraRig(btn.dataset.rig);
        renderCustomizeTab();
      });
    });

    sheetBody.querySelector('[data-toggle-orbit]').addEventListener('click', () => {
      playTactileClick();
      stage.setAutoOrbit(!stage.isAutoOrbit());
      renderCustomizeTab();
    });

    sheetBody.querySelectorAll('[data-tint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick();
        const hex = btn.dataset.tint;
        const strength = hex ? Math.max(0.75, stage.getParams().tintStrength || 0.75) : 0;
        stage.updateParams({ tintHex: hex, tintStrength: strength });
        renderCustomizeTab();
      });
    });

    sheetBody.querySelectorAll('[data-slider]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.slider;
        const val = Number(input.value);
        stage.updateParams({ [key]: val });
        if (key === 'tintStrength') sheetBody.querySelector('[data-val-tint]').textContent = `${Math.round(val * 100)}%`;
        if (key === 'speed') sheetBody.querySelector('[data-val-speed]').textContent = `${val.toFixed(2)}×`;
        if (key === 'scale') sheetBody.querySelector('[data-val-scale]').textContent = `${Math.round(val * 100)}%`;
        if (key === 'intensity') sheetBody.querySelector('[data-val-intensity]').textContent = `${Math.round(val * 100)}%`;
        if (key === 'cameraAngle') sheetBody.querySelector('[data-val-angle]').textContent = `${Math.round(val)}°`;
        if (key === 'offsetY') sheetBody.querySelector('[data-val-oy]').textContent = val.toFixed(1);
      });
    });

    sheetBody.querySelector('[data-reset-custom]').addEventListener('click', () => {
      playTactileClick();
      stage.setAutoOrbit(false);
      stage.resetCamera(0);
      stage.updateParams({ tintHex: '', tintStrength: 0, speed: 1, scale: 1, intensity: 1, cameraAngle: 0, offsetX: 0, offsetY: 0 });
      renderCustomizeTab();
    });

    sheetBody.querySelector('[data-save-custom]').addEventListener('click', () => {
      playTactileClick('confirm');
      triggerHaptic('medium');
      const base = stage.getPreset();
      const s = getState();
      const nextNum = s.customPresets.length + 1;
      const entry = {
        uid: `c_${Date.now()}`,
        name: `${base.title} #${nextNum}`,
        presetId: base.id,
        params: stage.getParams(),
        createdAt: Date.now(),
      };
      updateState({ customPresets: [entry, ...s.customPresets].slice(0, 30) }, true);
      const newly = evaluateAchievements();
      if (newly.length) showToast(`Achievement Unlocked: ${newly[0].title}!`);
      else showToast(`Saved "${entry.name}" to Saved Presets!`);
      refreshTopChrome();
    });
  }

  function renderComboTab() {
    const sec = stage.getSecondaryPreset();
    const secScale = stage.getSecondaryScale();

    sheetBody.innerHTML = `
      <div class="custom-stack">
        <div class="combo-banner">
          <div style="min-width:0;">
            <strong style="font-family:var(--font-display);font-size:15px;display:block;">Dual-Layer Combo FX</strong>
            <span style="font-size:13.5px;color:var(--text-secondary);">
              ${sec ? `Layer 2 Active: <strong>${sec.title}</strong>` : 'Stack a 2nd 3D VFX layer on top of your main effect!'}
            </span>
          </div>
          ${sec ? `<button type="button" class="baked-btn-secondary" data-clear-layer style="min-height:38px;font-size:13px;">Clear</button>` : ''}
        </div>

        ${sec ? `
          <div class="slider-row">
            <div class="slider-head"><span>Layer 2 Scale</span><span class="slider-val" data-val-l2>${Math.round(secScale * 100)}%</span></div>
            <input type="range" class="baked-fader" min="0.45" max="1.5" step="0.05" value="${secScale}" data-l2-scale />
          </div>
        ` : ''}

        <div class="preset-grid">
          ${COMBO_LAYER_PICKS.map((item) => {
            const p = getPresetById(item.id);
            const active = sec?.id === p.id;
            return `
              <button type="button" class="preset-card baked-card ${active ? 'active' : ''}" data-combo-id="${p.id}">
                <div class="preset-card-head">
                  <span class="palette-dots">
                    ${p.colors.map((hex) => `<span class="palette-dot" style="background:${hex};"></span>`).join('')}
                  </span>
                  <span class="preset-tag">${item.tag}</span>
                </div>
                <span class="preset-title">${item.label}</span>
                <span class="preset-desc">${active ? 'Active on Layer 2' : 'Tap to stack on Layer 2'}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    sheetBody.querySelector('[data-clear-layer]')?.addEventListener('click', () => {
      playTactileClick();
      stage.setSecondaryPreset(null);
      refreshTopChrome();
      renderComboTab();
    });

    sheetBody.querySelector('[data-l2-scale]')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      sheetBody.querySelector('[data-val-l2]').textContent = `${Math.round(val * 100)}%`;
      stage.setSecondaryPreset(stage.getSecondaryPreset(), val);
    });

    sheetBody.querySelectorAll('[data-combo-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick('confirm');
        triggerHaptic('light');
        const picked = getPresetById(btn.dataset.comboId);
        if (stage.getSecondaryPreset()?.id === picked.id) {
          stage.setSecondaryPreset(null);
          showToast('Secondary layer removed');
        } else {
          stage.setSecondaryPreset(picked, stage.getSecondaryScale());
          showToast(`Stacked "${picked.title}" on Layer 2!`);
        }
        refreshTopChrome();
        renderComboTab();
      });
    });
  }

  async function ensureHdOrSpriteAccess(label) {
    if (isProUnlocked()) return true;
    const s = getState();
    if (s.hdCredits > 0) {
      updateState({ hdCredits: s.hdCredits - 1 }, true);
      refreshTopChrome();
      return true;
    }
    const ad = await showOptInRewardedAd();
    if (ad.rewarded) {
      showToast(`${label} unlocked via Rewarded Ad!`);
      return true;
    }
    showToast(ad.reason || 'Watch an ad or upgrade to Pro ($4.99) for unlimited HD exports.');
    return false;
  }

  async function runExport(kind) {
    if (exporting) return;
    playTactileClick('confirm');
    triggerHaptic('medium');

    const needsHdCredit = exportHd || kind === 'sprite';
    if (needsHdCredit) {
      const ok = await ensureHdOrSpriteAccess(kind === 'sprite' ? 'Sprite Sheet' : '1080p 60fps HD');
      if (!ok) return;
    }

    exporting = true;
    lastSavedExport = null;
    renderExportTab(0.05, 'Preparing WebGL 2 export…');

    try {
      const onProgress = (ratio, msg) => updateExportProgress(ratio, msg);
      let out;
      if (kind === 'video') {
        out = await exportVideoClip(stage, { hd: exportHd, durationLimitSec: exportDurationSec, onProgress });
      } else if (kind === 'png') {
        out = await exportPngFrame(stage, { hd: exportHd, transparent: pngTransparent, onProgress });
      } else {
        out = await exportSpriteSheet(stage, { hd: exportHd, transparent: pngTransparent, onProgress });
      }

      const saved = await saveExportToDevice(out.blob, out.filename);
      lastSavedExport = { ...saved, filename: out.filename, title: stage.getPreset().title };

      const newly = recordCompletedExport({
        bgMode: stage.getBackground() === 'scene' ? 'green' : stage.getBackground(),
        isSprite: kind === 'sprite',
      });
      refreshTopChrome();

      if (newly.length) {
        showToast(`Saved & Unlocked "${newly[0].title}" (+${newly[0].rewardCredits} HD)!`, 3400);
      } else {
        showToast(`Saved to ${saved.locationLabel}: ${out.filename}`, 3000);
      }

      await maybeShowPostExportInterstitial();
    } catch (err) {
      showToast(err?.message || 'Export failed. Try PNG or Lower GPU Quality.', 3400);
    } finally {
      exporting = false;
      if (openTab === 'export') renderExportTab();
    }
  }

  function updateExportProgress(ratio, msg) {
    const fill = sheetBody.querySelector('[data-exp-fill]');
    const label = sheetBody.querySelector('[data-exp-label]');
    if (fill) fill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
    if (label) label.textContent = msg;
  }

  function renderExportTab(initProgress = 0, initMsg = '') {
    const s = getState();
    const pro = isProUnlocked();
    const bgKey = stage.getBackground() === 'scene' ? 'green' : stage.getBackground();
    const bgLabel = (BG_MODES[bgKey] || BG_MODES.green).label;
    const hdSub = pro ? 'Pro Unlimited' : s.hdCredits > 0 ? `Uses 1 HD Credit (${s.hdCredits} left)` : 'Opt-in Rewarded Ad';

    sheetBody.innerHTML = `
      <div class="export-stack">
        <div class="export-quality-row">
          <button type="button" class="quality-card baked-card ${!exportHd ? 'active' : ''}" data-exp-qual="sd">
            <strong>720p · 30fps</strong>
            <span>Free (${stage.getAspect()})</span>
          </button>
          <button type="button" class="quality-card baked-card ${exportHd ? 'active' : ''}" data-exp-qual="hd">
            <strong>1080p · 60fps HD</strong>
            <span>${hdSub}</span>
          </button>
        </div>

        <div class="setting-row" style="padding:8px 10px;">
          <div class="setting-label">
            <strong>Video Length</strong>
            <span>Clip duration for MP4/WebM export</span>
          </div>
          <div class="pill-choice">
            <button type="button" data-dur="3" class="${exportDurationSec === 3 ? 'active' : ''}">3s</button>
            <button type="button" data-dur="5" class="${exportDurationSec === 5 ? 'active' : ''}">5s</button>
            <button type="button" data-dur="0" class="${exportDurationSec === 0 ? 'active' : ''}">Loop</button>
          </div>
        </div>

        <div class="setting-row" style="padding:8px 10px;">
          <div class="setting-label">
            <strong>PNG / Sheet Key</strong>
            <span>Transparent Alpha or ${bgLabel} background</span>
          </div>
          <div class="pill-choice">
            <button type="button" data-png-alpha="yes" class="${pngTransparent ? 'active' : ''}">Alpha</button>
            <button type="button" data-png-alpha="no" class="${!pngTransparent ? 'active' : ''}">${bgLabel}</button>
          </div>
        </div>

        ${exporting ? `
          <div class="progress-box">
            <div style="display:flex;justify-content:space-between;font-family:var(--font-display);font-size:14.5px;font-weight:800;">
              <span data-exp-label>${initMsg || 'Exporting…'}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" data-exp-fill style="width:${Math.round(initProgress * 100)}%;"></div></div>
          </div>
        ` : `
          <div class="export-btn-grid">
            <button type="button" class="export-action-card baked-btn-primary" data-run-export="video">
              <strong>Video Clip</strong>
              <span>MP4 / WebM</span>
            </button>
            <button type="button" class="export-action-card baked-btn-secondary" data-run-export="png">
              <strong>PNG Frame</strong>
              <span>${pngTransparent ? 'Alpha PNG' : `${bgLabel} PNG`}</span>
            </button>
            <button type="button" class="export-action-card baked-btn-gold" data-run-export="sprite">
              <strong>4×4 Sheet</strong>
              <span>16 Frames</span>
            </button>
          </div>
        `}

        ${lastSavedExport ? `
          <div class="setting-row" style="border-color:var(--accent);background:var(--accent-soft);padding:10px 12px;">
            <div class="setting-label" style="min-width:0;">
              <strong>Saved to ${lastSavedExport.locationLabel}</strong>
              <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:205px;">${lastSavedExport.filename}</span>
            </div>
            <button type="button" class="baked-btn-primary" data-share-last style="min-height:38px;font-size:13.5px;">Share</button>
          </div>
        ` : ''}
      </div>
    `;

    sheetBody.querySelectorAll('[data-exp-qual]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick();
        exportHd = btn.dataset.expQual === 'hd';
        renderExportTab();
      });
    });

    sheetBody.querySelectorAll('[data-dur]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick();
        exportDurationSec = Number(btn.dataset.dur);
        renderExportTab();
      });
    });

    sheetBody.querySelectorAll('[data-png-alpha]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playTactileClick();
        pngTransparent = btn.dataset.pngAlpha === 'yes';
        renderExportTab();
      });
    });

    sheetBody.querySelectorAll('[data-run-export]').forEach((btn) => {
      btn.addEventListener('click', () => runExport(btn.dataset.runExport));
    });

    sheetBody.querySelector('[data-share-last]')?.addEventListener('click', async () => {
      playTactileClick();
      if (!lastSavedExport) return;
      await shareExportedFile({
        uri: lastSavedExport.uri,
        title: `${lastSavedExport.title} — ChromaFX Overlay`,
      });
    });
  }

  function renderSheet() {
    if (openTab === 'presets') renderPresetsTab();
    else if (openTab === 'customize') renderCustomizeTab();
    else if (openTab === 'combo') renderComboTab();
    else if (openTab === 'export') renderExportTab();
  }

  const ICON_PLAY = `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
  const ICON_PAUSE = `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;

  // Timeline Scrubber Events
  timelineScrub.addEventListener('pointerdown', () => {
    scrubbing = true;
    stage.setPlaying(false);
    playBtn.innerHTML = ICON_PLAY;
  });
  timelineScrub.addEventListener('input', () => {
    stage.scrubTo(Number(timelineScrub.value));
  });
  timelineScrub.addEventListener('pointerup', () => {
    scrubbing = false;
  });

  // Bottom Dock Tabs (toggle drawer open/closed cleanly!)
  container.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      playTactileClick();
      triggerHaptic('light');
      const key = tab.dataset.tab;
      setDrawerTab(openTab === key ? null : key);
    });
  });

  function stepPreset(delta) {
    const curId = stage.getPreset().id;
    const idx = CURATED_PRESETS.findIndex((p) => p.id === curId);
    const nextIdx = (idx + delta + CURATED_PRESETS.length) % CURATED_PRESETS.length;
    playTactileClick();
    triggerHaptic('light');
    selectPreset(CURATED_PRESETS[nextIdx]);
  }

  container.querySelector('[data-prev-fx]').addEventListener('click', () => stepPreset(-1));
  container.querySelector('[data-next-fx]').addEventListener('click', () => stepPreset(1));

  // Double-tap canvas to smoothly reset camera angle
  let lastCanvasTap = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    const now = performance.now();
    if (now - lastCanvasTap < 280) {
      stage.setAutoOrbit(false);
      stage.resetCamera(0);
      showToast('Camera reset', 1200);
    }
    lastCanvasTap = now;
  });

  // Swipe down on drawer header to collapse smoothly
  const drawerHeaderEl = container.querySelector('.drawer-header');
  let dragStartY = 0;
  drawerHeaderEl.addEventListener('pointerdown', (e) => { dragStartY = e.clientY; });
  drawerHeaderEl.addEventListener('pointerup', (e) => {
    if (e.clientY - dragStartY > 36) setDrawerTab(null);
  });

  container.querySelector('[data-open-presets-quick]').addEventListener('click', () => {
    playTactileClick();
    setDrawerTab(openTab === 'presets' ? null : 'presets');
  });

  container.querySelector('[data-drawer-close]').addEventListener('click', () => {
    playTactileClick();
    setDrawerTab(null);
  });

  drawerScrim.addEventListener('click', () => {
    playTactileClick();
    setDrawerTab(null);
  });

  container.querySelectorAll('[data-aspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playTactileClick();
      triggerHaptic('light');
      const aspect = btn.dataset.aspect;
      stage.setAspect(aspect);
      updateState({ aspectMode: aspect });
      fitCanvasFrame();
      refreshTopChrome();
      if (openTab === 'export') renderExportTab();
    });
  });

  container.querySelectorAll('[data-bg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playTactileClick();
      triggerHaptic('light');
      const bg = btn.dataset.bg;
      stage.setBackground(bg);
      updateState({ bgMode: bg });
      fitCanvasFrame();
      refreshTopChrome();
      if (openTab === 'export') renderExportTab();
    });
  });

  container.querySelector('[data-replay-fx]').addEventListener('click', () => {
    playTactileClick('confirm');
    triggerHaptic('light');
    stage.triggerReplay();
    playBtn.innerHTML = ICON_PAUSE;
  });

  guidesBtn.addEventListener('click', () => {
    playTactileClick();
    guidesVisible = !guidesVisible;
    guidesBtn.classList.toggle('active', guidesVisible);
    safeGuidesEl.classList.toggle('visible', guidesVisible);
  });

  cleanBtn.addEventListener('click', () => {
    playTactileClick();
    cleanView = !cleanView;
    if (cleanView) setDrawerTab(null);
    shellEl.classList.toggle('clean-view', cleanView);
    cleanBtn.classList.toggle('active', cleanView);
    if (cleanView) showToast('Clean Full-Screen Preview — tap ◎ to restore HUD', 2000);
  });

  playBtn.addEventListener('click', () => {
    playTactileClick();
    const next = !stage.isPlaying();
    stage.setPlaying(next);
    playBtn.innerHTML = next ? ICON_PAUSE : ICON_PLAY;
  });

  favBtn.addEventListener('click', () => {
    playTactileClick();
    triggerHaptic('light');
    const curId = stage.getPreset().id;
    const s = getState();
    const exists = s.favoriteIds.includes(curId);
    const favoriteIds = exists ? s.favoriteIds.filter((id) => id !== curId) : [curId, ...s.favoriteIds];
    updateState({ favoriteIds }, true);
    refreshTopChrome();
    if (openTab === 'presets' && browseMode === 'favorites') renderPresetsTab();
  });

  creditChip.addEventListener('click', () => {
    playTactileClick();
    setDrawerTab(null);
    openRemoveAdsModal({
      onStateRefresh: () => {
        refreshTopChrome();
        if (openTab === 'export') renderExportTab();
      },
    });
  });

  container.querySelector('[data-open-rewards]').addEventListener('click', () => {
    playTactileClick();
    setDrawerTab(null);
    openRewardsModal({
      onStateRefresh: () => {
        refreshTopChrome();
        if (openTab === 'export') renderExportTab();
      },
    });
  });

  container.querySelector('[data-open-ach]').addEventListener('click', () => {
    playTactileClick();
    setDrawerTab(null);
    openAchievementsModal();
  });

  container.querySelector('[data-open-settings]').addEventListener('click', () => {
    playTactileClick();
    setDrawerTab(null);
    openSettingsModal({
      onThemeChange,
      onQualityChange: (q) => {
        stage.setQuality(q);
        showToast(`Render quality set to ${q.toUpperCase()}`);
      },
      onReplayOnboarding,
      onStateRefresh: () => {
        refreshTopChrome();
        if (openTab === 'export') renderExportTab();
      },
    });
  });

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fitCanvasFrame()) : null;
  ro?.observe(heroStage);
  window.addEventListener('resize', fitCanvasFrame);

  fitCanvasFrame();
  refreshTopChrome();

  return {
    stage,
    refreshTopChrome,
    dispose() {
      ro?.disconnect();
      window.removeEventListener('resize', fitCanvasFrame);
      stage.dispose();
    },
  };
}
