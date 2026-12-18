import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fontsource/outfit/800.css';
import '@fontsource/outfit/900.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';

import './styles/tokens.css';
import './styles/studio.css';

import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { getState, loadState, saveTouchTimestamp, updateState } from './app/state.js';
import { computeOfflineReward } from './app/rewards.js';
import { initMonetization } from './app/monetization.js';
import { runDualSplash } from './ui/splash.js';
import { showOnboarding } from './ui/onboarding.js';
import { mountStudio } from './ui/studioShell.js';
import { openOfflineRewardModal } from './ui/modals.js';

function applyTheme(theme) {
  const resolved = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#080C13' : '#DBE3EE');

  if (Capacitor.isNativePlatform()) {
    StatusBar.setStyle({ style: resolved === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
    StatusBar.setBackgroundColor({ color: resolved === 'dark' ? '#080C13' : '#DBE3EE' }).catch(() => {});
  }
}

async function boot() {
  const root = document.getElementById('app');
  const state = await loadState();
  applyTheme(state.theme);

  const offlineInfo = state.onboardingDone ? computeOfflineReward(Date.now()) : { eligible: false };

  if (Capacitor.isNativePlatform()) {
    SplashScreen.hide().catch(() => {});
  }

  const isCaptureMode = typeof location !== 'undefined' && location.search.includes('capture=1');

  if (!isCaptureMode) {
    // Dual Sequential Splash Screens: (1) ChromaFX -> (2) F7 Developer (silent)
    await runDualSplash(root);

    // First-run 3-step visual onboarding
    if (!getState().onboardingDone) {
      await showOnboarding(root);
      updateState({ onboardingDone: true, lastActiveAt: Date.now() }, true);
    }
  }

  // Mount 1-screen Tactile Hardware Studio
  const studio = mountStudio(root, {
    onThemeChange: applyTheme,
    onReplayOnboarding: () => showOnboarding(root),
  });
  if (isCaptureMode) {
    window.__chromaStudio = studio;
  }

  // Initialize AdMob (policy-compliant Banner + preloads)
  initMonetization();

  // Offer Offline Studio Credits modal on return if eligible
  if (offlineInfo.eligible) {
    setTimeout(() => {
      openOfflineRewardModal(offlineInfo, {
        onStateRefresh: () => studio.refreshTopChrome(),
      });
    }, 450);
  } else {
    saveTouchTimestamp();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveTouchTimestamp();
  });
  window.addEventListener('beforeunload', () => saveTouchTimestamp());

  if (Capacitor.isNativePlatform()) {
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) saveTouchTimestamp();
    }).catch(() => {});
  }
}

boot();
