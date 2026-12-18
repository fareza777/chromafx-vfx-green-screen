import { PRESET_CATEGORIES, filterPresets, getPresetById } from '../catalog/curatedPresets.js';
import { ASPECT_RATIOS, BG_MODES, createChromaStage } from '../engine/chromaStage.js';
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

const TINT_SWATCHES = [
  { label: 'Original', hex: '' },
  { label: 'Solar Orange', hex: '#FF6B1A' },
  { label: 'Electric Cyan', hex: '#00E5FF' },
  { label: 'Emerald', hex: '#00E676' },
  { label: 'Plasma Violet', hex: '#A855F7' },
  { label: 'Crimson', hex: '#FF2E54' },
  { label: 'Gold', hex: '#FFD166' },
];

export function mountStudio(container, { onThemeChange, onReplayOnboarding }) {
  const initialState = getState();
  const initialPreset = getPresetById(initialState.lastPresetId);

  container.innerHTML = `
    <div class="studio-shell">
      <header class="studio-topbar">
        <div class="brand-pill">
          <img src="./icons/chromafx_logo.svg" alt="ChromaFX" />
          <div class="brand-meta">
            <span class="brand-name">ChromaFX</span>
            <span class="brand-active-fx" data-active-name>${initialPreset.title}</span>
          </div>
        </div>
        <div class="topbar-actions">
          <button type="button" class="credit-chip" data-open-pro title="HD Credits & Remove Ads"></button>
          <button type="button" class="icon-btn" data-open-rewards aria-label="Daily Rewards" title="Daily Rewards">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>
            <span class="badge-dot" data-daily-dot style="display:none;"></span>
          </button>
          <button type="button" class="icon-btn" data-open-ach aria-label="Achievements" title="Achievements">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
          </button>
          <button type="button" class="icon-btn" data-open-settings aria-label="Settings" title="Settings">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
        </div>
      </header>

      <main class="stage-well" data-stage-well>
        <div class="stage-float-top">
          <div class="seg-group" data-aspect-group>
            <button type="button" class="seg-btn" data-aspect="9:16">9:16</button>
            <button type="button" class="seg-btn" data-aspect="16:9">16:9</button>
            <button type="button" class="seg-btn" data-aspect="1:1">1:1</button>
          </div>
          <div class="stage-mini-tools">
            <button type="button" class="stage-pill-btn" data-toggle-play aria-label="Play or Pause" title="Play / Pause">⏸</button>
            <button type="button" class="stage-pill-btn" data-reset-cam aria-label="Reset Camera" title="Reset Camera">↺</button>
            <button type="button" class="stage-pill-btn" data-toggle-fav aria-label="Favorite" title="Favorite">♥</button>
          </div>
        </div>

        <div class="canvas-frame" data-canvas-frame>
          <canvas data-vfx-canvas></canvas>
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
        </div>
      </main>

      <section class="bottom-sheet">
        <div class="sheet-tabs" role="tablist">
          <button type="button" class="sheet-tab active" data-tab="presets">Presets</button>
          <button type="button" class="sheet-tab" data-tab="customize">Customize</button>
          <button type="button" class="sheet-tab" data-tab="export">Export</button>
        </div>
        <div class="sheet-body" data-sheet-body></div>
      </section>
    </div>
  `;

  const stageWell = container.querySelector('[data-stage-well]');
  const canvasFrame = container.querySelector('[data-canvas-frame]');
  const canvas = container.querySelector('[data-vfx-canvas]');
  const sheetBody = container.querySelector('[data-sheet-body]');
  const activeNameEl = container.querySelector('[data-active-name]');
  const creditChip = container.querySelector('[data-open-pro]');
  const dailyDot = container.querySelector('[data-daily-dot]');
  const playBtn = container.querySelector('[data-toggle-play]');
  const favBtn = container.querySelector('[data-toggle-fav]');

  // Create live WebGL 2 Stage
  const stage = createChromaStage(canvas, initialPreset, {
    tintHex: '',
    tintStrength: 0,
    speed: 1,
    scale: 1,
    intensity: 1,
    cameraAngle: 0,
  });
  stage.setQuality(initialState.quality);
  stage.setBackground(initialState.bgMode);
  stage.setAspect(initialState.aspectMode);

  // Local UI controller state
  let activeTab = 'presets';
  let browseCategory = 'all';
  let browseMode = 'catalog'; // 'catalog' | 'favorites' | 'saved'
  let searchQuery = '';
  let exportHd = false;
  let pngTransparent = true;
  let exporting = false;
  let lastSavedExport = null;

  function fitCanvasFrame() {
    const wellW = Math.max(120, stageWell.clientWidth - 20);
    const wellH = Math.max(140, stageWell.clientHeight - 96);
    const ratio = (ASPECT_RATIOS[stage.getAspect()] || ASPECT_RATIOS['9:16']).ratio;
    let w = wellW;
    let h = w / ratio;
    if (h > wellH) {
      h = wellH;
      w = h * ratio;
    }
    canvasFrame.style.width = `${Math.round(w)}px`;
    canvasFrame.style.height = `${Math.round(h)}px`;
    const bgInfo = BG_MODES[stage.getBackground()] || BG_MODES.green;
    canvasFrame.style.background = bgInfo.hex;
    stage.resize();
  }

  function refreshTopChrome() {
    const s = getState();
    const pro = isProUnlocked();
    creditChip.className = `credit-chip ${pro ? 'pro' : ''}`;
    creditChip.textContent = pro ? 'PRO · ∞ HD' : `★ ${s.hdCredits} HD`;
    dailyDot.style.display = canClaimDailyReward() ? 'block' : 'none';

    const cur = stage.getPreset();
    activeNameEl.textContent = cur.title;
    const isFav = s.favoriteIds.includes(cur.id);
    favBtn.classList.toggle('fav-on', isFav);
    favBtn.textContent = isFav ? '♥' : '♡';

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
    };
    stage.loadEffect(preset, params, true);
    if (customParams?.cameraAngle !== undefined) {
      stage.setCameraAngle(customParams.cameraAngle);
    }
    updateState({ lastPresetId: preset.id });
    refreshTopChrome();
    if (activeTab === 'presets') renderSheet();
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
        <div class="search-row">
          <input type="search" class="search-input" data-search placeholder="Search 96 3D VFX (fire, spark, wave, rift…)" value="${searchQuery.replace(/"/g, '&quot;')}" />
        </div>
        <div class="cat-strip">
          ${PRESET_CATEGORIES.map((c) => `
            <button type="button" class="cat-pill ${browseMode === 'catalog' && browseCategory === c.id ? 'active' : ''}" data-cat="${c.id}">
              ${c.label}
            </button>
          `).join('')}
          <button type="button" class="cat-pill ${browseMode === 'favorites' ? 'active' : ''}" data-mode="favorites">♥ Favs</button>
          <button type="button" class="cat-pill ${browseMode === 'saved' ? 'active' : ''}" data-mode="saved">Saved (${s.customPresets.length})</button>
        </div>
      </div>

      ${browseMode === 'saved' ? renderSavedCustomCards(s.customPresets) : `
        <div class="preset-grid">
          ${list.length ? list.map((p) => `
            <button type="button" class="preset-card ${p.id === curId ? 'active' : ''}" data-preset-id="${p.id}">
              <div class="preset-card-head">
                <span class="palette-dots">
                  ${p.colors.map((hex) => `<span class="palette-dot" style="background:${hex};"></span>`).join('')}
                </span>
                <span class="preset-tag">${p.loop ? 'Loop' : `${p.duration.toFixed(1)}s`}</span>
              </div>
              <span class="preset-title">${p.title}</span>
              <span class="preset-desc">${p.description}</span>
            </button>
          `).join('') : `<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:18px 0;">No presets match your filter.</p>`}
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
      return `<p class="justified" style="color:var(--text-muted);font-size:12.5px;padding:14px 4px;">No custom recipes saved yet. Open the Customize tab to tweak tint, speed, scale, and camera angle, then tap Save Custom.</p>`;
    }
    return `
      <div class="preset-grid">
        ${items.map((item) => {
          const base = getPresetById(item.presetId);
          return `
            <button type="button" class="preset-card" data-custom-uid="${item.uid}">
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
    sheetBody.innerHTML = `
      <div class="custom-stack">
        <div class="tint-row">
          <span style="font-size:12px;font-weight:700;">Color Tint</span>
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
          <input type="range" min="0" max="1" step="0.05" value="${p.tintStrength || 0}" data-slider="tintStrength" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Playback Speed</span><span class="slider-val" data-val-speed>${p.speed.toFixed(2)}×</span></div>
          <input type="range" min="0.25" max="2.5" step="0.05" value="${p.speed}" data-slider="speed" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Effect Scale</span><span class="slider-val" data-val-scale>${Math.round(p.scale * 100)}%</span></div>
          <input type="range" min="0.45" max="2.0" step="0.05" value="${p.scale}" data-slider="scale" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Glow Intensity</span><span class="slider-val" data-val-intensity>${Math.round(p.intensity * 100)}%</span></div>
          <input type="range" min="0.4" max="1.9" step="0.05" value="${p.intensity}" data-slider="intensity" />
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>Camera Angle</span><span class="slider-val" data-val-angle>${Math.round(p.cameraAngle)}°</span></div>
          <input type="range" min="-180" max="180" step="3" value="${p.cameraAngle}" data-slider="cameraAngle" />
        </div>

        <div class="custom-actions">
          <button type="button" class="btn-secondary" data-reset-custom>Reset</button>
          <button type="button" class="btn-primary" data-save-custom>Save Custom Recipe</button>
        </div>
      </div>
    `;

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
      });
    });

    sheetBody.querySelector('[data-reset-custom]').addEventListener('click', () => {
      playTactileClick();
      stage.resetCamera(0);
      stage.updateParams({ tintHex: '', tintStrength: 0, speed: 1, scale: 1, intensity: 1, cameraAngle: 0 });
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

  async function ensureHdOrSpriteAccess(label) {
    if (isProUnlocked()) return true;
    const s = getState();
    if (s.hdCredits > 0) {
      updateState({ hdCredits: s.hdCredits - 1 }, true);
      refreshTopChrome();
      return true;
    }
    // Opt-in Rewarded Ad when out of HD credits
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
        out = await exportVideoClip(stage, { hd: exportHd, onProgress });
      } else if (kind === 'png') {
        out = await exportPngFrame(stage, { hd: exportHd, transparent: pngTransparent, onProgress });
      } else {
        out = await exportSpriteSheet(stage, { hd: exportHd, transparent: pngTransparent, onProgress });
      }

      const saved = await saveExportToDevice(out.blob, out.filename);
      lastSavedExport = { ...saved, filename: out.filename, title: stage.getPreset().title };

      const newly = recordCompletedExport({
        bgMode: stage.getBackground(),
        isSprite: kind === 'sprite',
      });
      refreshTopChrome();

      if (newly.length) {
        showToast(`Saved & Unlocked "${newly[0].title}" (+${newly[0].rewardCredits} HD)!`, 3400);
      } else {
        showToast(`Saved to ${saved.locationLabel}: ${out.filename}`, 3000);
      }

      // Policy-compliant post-export interstitial (fair cooldown, never interrupts editing)
      await maybeShowPostExportInterstitial();
    } catch (err) {
      showToast(err?.message || 'Export failed. Try PNG or Lower GPU Quality.', 3400);
    } finally {
      exporting = false;
      renderExportTab();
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
    const bgLabel = (BG_MODES[stage.getBackground()] || BG_MODES.green).label;
    const hdSub = pro ? 'Pro Unlimited' : s.hdCredits > 0 ? `Uses 1 HD Credit (${s.hdCredits} left)` : 'Opt-in Rewarded Ad';

    sheetBody.innerHTML = `
      <div class="export-stack">
        <div class="export-quality-row">
          <button type="button" class="quality-card ${!exportHd ? 'active' : ''}" data-exp-qual="sd">
            <strong>720p · 30fps Standard</strong>
            <span>Free · Fast export (${stage.getAspect()})</span>
          </button>
          <button type="button" class="quality-card ${exportHd ? 'active' : ''}" data-exp-qual="hd">
            <strong>1080p · 60fps HD</strong>
            <span>${hdSub}</span>
          </button>
        </div>

        <div class="setting-row" style="padding:7px 10px;">
          <div class="setting-label">
            <strong style="font-size:12px;">PNG / Sprite Background</strong>
            <span style="font-size:11px;">Transparent Alpha or current ${bgLabel} key</span>
          </div>
          <div class="pill-choice">
            <button type="button" data-png-alpha="yes" class="${pngTransparent ? 'active' : ''}">Alpha</button>
            <button type="button" data-png-alpha="no" class="${!pngTransparent ? 'active' : ''}">${bgLabel}</button>
          </div>
        </div>

        ${exporting ? `
          <div class="progress-box">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
              <span data-exp-label>${initMsg || 'Exporting…'}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" data-exp-fill style="width:${Math.round(initProgress * 100)}%;"></div></div>
          </div>
        ` : `
          <div class="export-btn-grid">
            <button type="button" class="export-action-card primary" data-run-export="video">
              <strong>Video Clip</strong>
              <span>MP4 / WebM</span>
            </button>
            <button type="button" class="export-action-card" data-run-export="png">
              <strong>PNG Frame</strong>
              <span>${pngTransparent ? 'Alpha PNG' : `${bgLabel} PNG`}</span>
            </button>
            <button type="button" class="export-action-card" data-run-export="sprite">
              <strong>4×4 Sheet</strong>
              <span>16 Frames</span>
            </button>
          </div>
        `}

        ${lastSavedExport ? `
          <div class="setting-row" style="border-color:var(--accent);background:var(--accent-soft);padding:8px 10px;">
            <div class="setting-label" style="min-width:0;">
              <strong style="font-size:12px;">Saved to ${lastSavedExport.locationLabel}</strong>
              <span style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:210px;">${lastSavedExport.filename}</span>
            </div>
            <button type="button" class="btn-primary" data-share-last style="height:32px;padding:0 12px;font-size:12px;">Share</button>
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
    container.querySelectorAll('[data-tab]').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === activeTab);
    });
    if (activeTab === 'presets') renderPresetsTab();
    else if (activeTab === 'customize') renderCustomizeTab();
    else renderExportTab();
  }

  // Event bindings
  container.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      playTactileClick();
      activeTab = tab.dataset.tab;
      renderSheet();
    });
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
      if (activeTab === 'export') renderExportTab();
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
      if (activeTab === 'export') renderExportTab();
    });
  });

  playBtn.addEventListener('click', () => {
    playTactileClick();
    const next = !stage.isPlaying();
    stage.setPlaying(next);
    playBtn.textContent = next ? '⏸' : '▶';
  });

  container.querySelector('[data-reset-cam]').addEventListener('click', () => {
    playTactileClick();
    stage.resetCamera(0);
    stage.updateParams({ cameraAngle: 0 });
    if (activeTab === 'customize') renderCustomizeTab();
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
    if (activeTab === 'presets' && browseMode === 'favorites') renderPresetsTab();
  });

  creditChip.addEventListener('click', () => {
    playTactileClick();
    openRemoveAdsModal({
      onStateRefresh: () => {
        refreshTopChrome();
        if (activeTab === 'export') renderExportTab();
      },
    });
  });

  container.querySelector('[data-open-rewards]').addEventListener('click', () => {
    playTactileClick();
    openRewardsModal({
      onStateRefresh: () => {
        refreshTopChrome();
        if (activeTab === 'export') renderExportTab();
      },
    });
  });

  container.querySelector('[data-open-ach]').addEventListener('click', () => {
    playTactileClick();
    openAchievementsModal();
  });

  container.querySelector('[data-open-settings]').addEventListener('click', () => {
    playTactileClick();
    openSettingsModal({
      onThemeChange,
      onQualityChange: (q) => {
        stage.setQuality(q);
        showToast(`Render quality set to ${q.toUpperCase()}`);
      },
      onReplayOnboarding,
      onStateRefresh: () => {
        refreshTopChrome();
        if (activeTab === 'export') renderExportTab();
      },
    });
  });

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fitCanvasFrame()) : null;
  ro?.observe(stageWell);
  window.addEventListener('resize', fitCanvasFrame);

  fitCanvasFrame();
  refreshTopChrome();
  renderSheet();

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
