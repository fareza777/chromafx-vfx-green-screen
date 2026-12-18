import { getState, updateState } from '../app/state.js';
import {
  ACHIEVEMENTS_CATALOG,
  claimDailyReward,
  claimOfflineReward,
  getNextDailyRewardInfo,
} from '../app/rewards.js';
import {
  AdConfig,
  isProUnlocked,
  purchaseRemoveAds,
  restorePurchases,
  showOptInRewardedAd,
} from '../app/monetization.js';
import { openStoreRatePage, shareAppLink, triggerHaptic } from '../app/native.js';
import { playTactileClick } from '../app/sfx.js';

export const APP_VERSION = '1.3.0';

const APACHE_NOTICE_TEXT = `ChromaFX — VFX Green Screen: 3D Overlay
Published by F7 Developer

Upstream Attribution (Apache License, Version 2.0):
This application integrates curated procedural 3D WebGL 2 visual effect renderers derived from:

  Eteru-ThreeJS-VFX
  Author: SunneV
  Source: https://github.com/SunneV/Eteru-ThreeJS-VFX
  License: Apache License, Version 2.0

Third-Party Components:
  • Three.js & OrbitControls (v0.180.0) — MIT License
    Copyright © 2010-2025 three.js authors
  • Capacitor Core & Android Plugins — MIT License
    Copyright © Ionic Team
  • Outfit & Space Grotesk Fonts — SIL Open Font License 1.1

Modifications by F7 Developer:
  • Curated 96 inanimate natural, industrial, and sci-fi VFX presets.
  • Removed non-applicable fantasy/creature/audio modules.
  • Added Blender-baked 3D tactile studio GUI, pixel-pure Green/Blue/Black post-bloom chroma compositing, Dual-Layer Combo FX, timeline scrubber, camera rigs, live scene preview, and Android gallery export pipeline.

Licensed under the Apache License, Version 2.0:
http://www.apache.org/licenses/LICENSE-2.0`;

export function showToast(message, durationMs = 2600) {
  document.querySelector('.toast-banner')?.remove();
  const el = document.createElement('div');
  el.className = 'toast-banner';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), durationMs);
}

function openModalShell(title, renderBody) {
  document.querySelector('.modal-backdrop')?.remove();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-sheet baked-modal" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="modal-header">
        <h2>${title}</h2>
        <button type="button" class="modal-close-btn" data-close aria-label="Close">✕</button>
      </div>
      <div class="modal-body"></div>
    </div>
  `;

  const body = backdrop.querySelector('.modal-body');
  const close = () => {
    playTactileClick();
    backdrop.remove();
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelector('[data-close]').addEventListener('click', close);
  renderBody(body, close);
  document.body.appendChild(backdrop);
  return { close };
}

export function openSettingsModal({ onThemeChange, onQualityChange, onReplayOnboarding, onStateRefresh }) {
  openModalShell('Studio Settings', (body, close) => {
    function render() {
      const s = getState();
      body.innerHTML = `
        <div class="setting-row">
          <div class="setting-label">
            <strong>Appearance Theme</strong>
            <span>Light Ceramic Deck or Dark Titanium</span>
          </div>
          <div class="pill-choice">
            <button type="button" data-theme="light" class="${s.theme === 'light' ? 'active' : ''}">Light</button>
            <button type="button" data-theme="dark" class="${s.theme === 'dark' ? 'active' : ''}">Dark</button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-label">
            <strong>Mobile GPU Quality</strong>
            <span>Lower resolution keeps mid-range phones cool</span>
          </div>
          <div class="pill-choice">
            <button type="button" data-qual="low" class="${s.quality === 'low' ? 'active' : ''}">Low</button>
            <button type="button" data-qual="medium" class="${s.quality === 'medium' ? 'active' : ''}">Med</button>
            <button type="button" data-qual="high" class="${s.quality === 'high' ? 'active' : ''}">High</button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-label">
            <strong>Tactile UI Clicks</strong>
            <span>Subtle mechanical click feedback (zero music)</span>
          </div>
          <div class="pill-choice">
            <button type="button" data-sfx="on" class="${s.sfxEnabled ? 'active' : ''}">On</button>
            <button type="button" data-sfx="off" class="${!s.sfxEnabled ? 'active' : ''}">Off</button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-label">
            <strong>Haptic Feedback</strong>
            <span>Light vibration on taps & exports</span>
          </div>
          <div class="pill-choice">
            <button type="button" data-hap="on" class="${s.hapticsEnabled ? 'active' : ''}">On</button>
            <button type="button" data-hap="off" class="${!s.hapticsEnabled ? 'active' : ''}">Off</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px;">
          <button type="button" class="baked-btn-secondary" data-action="rate">Rate App</button>
          <button type="button" class="baked-btn-secondary" data-action="share">Share App</button>
          <button type="button" class="baked-btn-secondary" data-action="restore">Restore IAP</button>
          <button type="button" class="baked-btn-secondary" data-action="about">About & License</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" class="baked-btn-secondary" data-action="privacy">Privacy Policy</button>
          <button type="button" class="baked-btn-secondary" data-action="guide">Quick Guide</button>
        </div>
      `;

      body.querySelectorAll('[data-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.theme;
          playTactileClick();
          triggerHaptic('light');
          updateState({ theme: val }, true);
          onThemeChange?.(val);
          render();
        });
      });

      body.querySelectorAll('[data-qual]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.qual;
          playTactileClick();
          triggerHaptic('light');
          updateState({ quality: val }, true);
          onQualityChange?.(val);
          render();
        });
      });

      body.querySelectorAll('[data-sfx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const on = btn.dataset.sfx === 'on';
          updateState({ sfxEnabled: on }, true);
          if (on) playTactileClick('confirm');
          render();
        });
      });

      body.querySelectorAll('[data-hap]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const on = btn.dataset.hap === 'on';
          playTactileClick();
          updateState({ hapticsEnabled: on }, true);
          if (on) triggerHaptic('light');
          render();
        });
      });

      body.querySelector('[data-action="rate"]').addEventListener('click', () => {
        playTactileClick();
        openStoreRatePage();
      });

      body.querySelector('[data-action="share"]').addEventListener('click', async () => {
        playTactileClick();
        const res = await shareAppLink();
        if (res === 'copied') showToast('App link copied to clipboard!');
      });

      body.querySelector('[data-action="restore"]').addEventListener('click', async () => {
        playTactileClick();
        const res = await restorePurchases();
        showToast(res.message);
        onStateRefresh?.();
      });

      body.querySelector('[data-action="about"]').addEventListener('click', () => {
        playTactileClick();
        openAboutModal();
      });

      body.querySelector('[data-action="privacy"]').addEventListener('click', () => {
        playTactileClick();
        openPrivacyModal();
      });

      body.querySelector('[data-action="guide"]').addEventListener('click', () => {
        playTactileClick();
        close();
        onReplayOnboarding?.();
      });
    }

    render();
  });
}

export function openAboutModal() {
  openModalShell('About ChromaFX', (body) => {
    body.innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;padding:12px;border-radius:14px;background:var(--bg-elevated);border:1.5px solid var(--border-strong);">
        <img src="./gui/chromafx_hero_icon.jpg" alt="ChromaFX" style="width:56px;height:56px;border-radius:14px;object-fit:cover;border:1.5px solid var(--accent);" />
        <div>
          <strong style="font-family:var(--font-display);font-size:17px;display:block;">ChromaFX</strong>
          <span style="font-size:13.5px;color:var(--text-secondary);">VFX Green Screen: 3D Overlay · v${APP_VERSION}</span>
        </div>
      </div>

      <p class="justified" style="margin:0;color:var(--text-secondary);font-size:14.5px;line-height:1.6;">
        ChromaFX is a mobile-first 3D visual effects studio built by F7 Developer for mobile video editors and content creators. Customize real-time WebGL 2 fire, explosions, lightning, water, smoke, sci-fi, and particle effects, stack dual-layer combos, scrub frame-by-frame over pixel-exact Green Screen, Blue Screen, Black Screen, or live scene preview, and export directly to your device gallery in seconds.
      </p>

      <div style="display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:#07060C;color:#FFFFFF;border:1.5px solid #2a3448;">
        <img src="./brand/f7_mark.svg" alt="F7 Developer" style="width:46px;height:auto;" />
        <div>
          <strong style="font-family:var(--font-display);font-size:15px;display:block;">F7 Developer</strong>
          <span style="font-size:13px;color:#b2c2d8;">Clean Mobile Creative Tools & Apps</span>
        </div>
      </div>

      <strong style="font-family:var(--font-display);font-size:14px;margin-top:2px;">Open-Source Attribution (Apache-2.0 LICENSE & NOTICE)</strong>
      <div class="license-box">${APACHE_NOTICE_TEXT}</div>
    `;
  });
}

export function openPrivacyModal() {
  openModalShell('Privacy Policy', (body) => {
    body.innerHTML = `
      <p class="justified" style="margin:0;font-size:14.5px;color:var(--text-secondary);line-height:1.6;">
        ChromaFX processes all 3D rendering, customization, and video or image exports locally on your device. Your custom presets, favorites, preferences, and credits are stored strictly in local device storage and are never uploaded to external servers.
      </p>
      <p class="justified" style="margin:0;font-size:14.5px;color:var(--text-secondary);line-height:1.6;">
        The free version displays policy-compliant Google AdMob advertisements (Banner, optional Rewarded ads, and infrequent post-export Interstitial ads). Google AdMob may process standard device advertising identifiers in accordance with Google Play policies and user consent preferences. Purchasing Remove Ads (${AdConfig.IAP_PRICE_LABEL}) disables all Banner and Interstitial advertisements permanently.
      </p>
      <p class="justified" style="margin:0;font-size:14.5px;color:var(--text-secondary);line-height:1.6;">
        Storage and file sharing permissions are used exclusively when you tap Export or Share to save your rendered 3D overlays to your device gallery or hand them off to your video editing application.
      </p>
    `;
  });
}

export function openAchievementsModal() {
  openModalShell('Studio Achievements', (body) => {
    const s = getState();
    const unlockedCount = Object.keys(s.achievements).length;
    body.innerHTML = `
      <p class="justified" style="margin:0;font-size:14.5px;color:var(--text-secondary);line-height:1.55;">
        Complete studio milestones to earn free HD Export Credits. Progress is saved automatically (${unlockedCount} of ${ACHIEVEMENTS_CATALOG.length} unlocked).
      </p>
      ${ACHIEVEMENTS_CATALOG.map((ach) => {
        const done = Boolean(s.achievements[ach.id]);
        const [cur, max] = ach.progress(s);
        return `
          <div class="ach-card ${done ? 'done' : ''}">
            <div style="min-width:0;">
              <strong style="font-family:var(--font-display);font-size:15px;display:block;">${done ? '✓ ' : ''}${ach.title}</strong>
              <span style="font-size:13.5px;color:var(--text-secondary);">${ach.description}</span>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <strong style="font-family:var(--font-display);font-size:14px;color:var(--pro-gold);display:block;">+${ach.rewardCredits} HD</strong>
              <span style="font-size:12.5px;color:var(--text-muted);font-weight:700;">${cur}/${max}</span>
            </div>
          </div>
        `;
      }).join('')}
    `;
  });
}

export function openRewardsModal({ onStateRefresh }) {
  openModalShell('Daily Studio Rewards', (body, close) => {
    function render() {
      const info = getNextDailyRewardInfo();
      const s = getState();
      const currentIdx = info.streak % info.ladder.length;
      body.innerHTML = `
        <p class="justified" style="margin:0;font-size:14.5px;color:var(--text-secondary);line-height:1.55;">
          Return daily to collect free 1080p 60fps HD Export Credits. Your current balance is <strong>${s.hdCredits} HD Credits</strong>${isProUnlocked() ? ' (Pro Unlimited Active)' : ''}.
        </p>
        <div class="daily-grid">
          ${info.ladder.map((step, idx) => {
            const isCurrent = idx === currentIdx && info.available;
            const isPast = idx < currentIdx;
            return `
              <div class="daily-tile ${isCurrent ? 'current' : ''} ${isPast ? 'claimed' : ''}">
                <span style="font-size:12px;color:var(--text-muted);font-weight:800;">${step.label}</span>
                <strong style="font-family:var(--font-display);font-size:16px;color:var(--pro-gold);">+${step.credits}</strong>
                <span style="font-size:11.5px;color:var(--text-secondary);font-weight:700;">HD</span>
              </div>
            `;
          }).join('')}
        </div>
        ${info.available ? `
          <div style="display:grid;grid-template-columns:1fr 1.35fr;gap:8px;margin-top:4px;">
            <button type="button" class="baked-btn-secondary" data-claim="1">Claim +${info.currentStep.credits}</button>
            <button type="button" class="baked-btn-gold" data-claim="2">Watch Ad · 2× (+${info.currentStep.credits * 2})</button>
          </div>
        ` : `
          <div class="setting-row">
            <div class="setting-label">
              <strong>Today's reward collected</strong>
              <span>Come back tomorrow for Day ${(info.streak % 7) + 1} HD credits.</span>
            </div>
          </div>
        `}
      `;

      body.querySelector('[data-claim="1"]')?.addEventListener('click', () => {
        playTactileClick('confirm');
        triggerHaptic('medium');
        const res = claimDailyReward(1);
        if (res.claimed) {
          showToast(`+${res.credits} HD Export Credits added!`);
          onStateRefresh?.();
          render();
        }
      });

      body.querySelector('[data-claim="2"]')?.addEventListener('click', async () => {
        playTactileClick();
        const ad = await showOptInRewardedAd();
        if (!ad.rewarded) {
          showToast(ad.reason || 'Rewarded ad not completed.');
          return;
        }
        triggerHaptic('medium');
        const res = claimDailyReward(2);
        if (res.claimed) {
          showToast(`2× Bonus! +${res.credits} HD Export Credits added!`);
          onStateRefresh?.();
          close();
        }
      });
    }
    render();
  });
}

export function openOfflineRewardModal(offlineInfo, { onStateRefresh }) {
  openModalShell('Welcome Back — Offline Credits', (body, close) => {
    const hrs = Math.max(1, Math.round(offlineInfo.elapsedMinutes / 60));
    body.innerHTML = `
      <p class="justified" style="margin:0;font-size:14.5px;color:var(--text-secondary);line-height:1.58;">
        While you were away (~${hrs}h), your ChromaFX render queue generated <strong>+${offlineInfo.credits} free HD Export Credit${offlineInfo.credits > 1 ? 's' : ''}</strong> for your next 1080p 60fps overlay exports.
      </p>
      <div style="display:grid;grid-template-columns:1fr 1.35fr;gap:8px;">
        <button type="button" class="baked-btn-secondary" data-off="1">Claim +${offlineInfo.credits}</button>
        <button type="button" class="baked-btn-gold" data-off="2">Watch Ad · 2× (+${offlineInfo.credits * 2})</button>
      </div>
    `;

    body.querySelector('[data-off="1"]').addEventListener('click', () => {
      playTactileClick('confirm');
      const added = claimOfflineReward(offlineInfo.credits, 1);
      showToast(`+${added} Offline HD Credits claimed!`);
      onStateRefresh?.();
      close();
    });

    body.querySelector('[data-off="2"]').addEventListener('click', async () => {
      playTactileClick();
      const ad = await showOptInRewardedAd();
      if (!ad.rewarded) {
        showToast(ad.reason || 'Rewarded ad was not completed.');
        return;
      }
      const added = claimOfflineReward(offlineInfo.credits, 2);
      showToast(`2× Offline Bonus! +${added} HD Credits claimed!`);
      onStateRefresh?.();
      close();
    });
  });
}

export function openRemoveAdsModal({ onStateRefresh }) {
  openModalShell('Remove Ads & Unlimited HD', (body, close) => {
    const owned = isProUnlocked();
    body.innerHTML = `
      <p class="justified" style="margin:0;font-size:14.5px;color:var(--text-secondary);line-height:1.6;">
        Upgrade once for <strong>${AdConfig.IAP_PRICE_LABEL}</strong> to remove all Banner and Interstitial advertisements permanently and unlock unlimited 1080p 60fps HD video clips and 4×4 sprite sheet exports without spending credits.
      </p>

      <div class="setting-row">
        <div class="setting-label">
          <strong>Zero Banner & Interstitial Ads</strong>
          <span>Full-height distraction-free 3D chroma console</span>
        </div>
        <span style="color:var(--accent);font-weight:900;font-size:18px;">✓</span>
      </div>

      <div class="setting-row">
        <div class="setting-label">
          <strong>Unlimited 1080p 60fps HD & Sprite Sheets</strong>
          <span>Export as many HD overlays as you want, anytime</span>
        </div>
        <span style="color:var(--accent);font-weight:900;font-size:18px;">✓</span>
      </div>

      ${owned ? `
        <div class="setting-row" style="border-color:var(--accent);background:var(--accent-soft);">
          <div class="setting-label">
            <strong>ChromaFX Pro Active</strong>
            <span>Thank you for supporting F7 Developer!</span>
          </div>
          <strong style="color:var(--accent);font-family:var(--font-display);">OWNED</strong>
        </div>
      ` : `
        <button type="button" class="baked-btn-gold" data-buy style="width:100%;">
          Remove Ads Forever — ${AdConfig.IAP_PRICE_LABEL}
        </button>
        <button type="button" class="baked-btn-secondary" data-restore style="width:100%;">
          Restore Previous Purchase
        </button>
      `}
    `;

    body.querySelector('[data-buy]')?.addEventListener('click', async () => {
      playTactileClick('confirm');
      triggerHaptic('medium');
      const res = await purchaseRemoveAds();
      showToast(res.message, 3400);
      if (res.success) {
        onStateRefresh?.();
        close();
      }
    });

    body.querySelector('[data-restore]')?.addEventListener('click', async () => {
      playTactileClick();
      const res = await restorePurchases();
      showToast(res.message, 3200);
      if (res.restored) {
        onStateRefresh?.();
        close();
      }
    });
  });
}
