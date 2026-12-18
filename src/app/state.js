import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const STORAGE_KEY = 'chromafx_state_v1';
const SCHEMA_VERSION = 1;

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    onboardingDone: false,
    theme: 'light',            // Standar F7 Developer: Light Mode default
    quality: 'medium',         // Mobile GPU guard: low | medium | high
    sfxEnabled: true,          // Subtle non-musical tactile clicks only
    hapticsEnabled: true,
    lastPresetId: 4785,        // Summit Thunderstorm (dramatic first impression!)
    bgMode: 'green',           // green | blue | black | studio
    aspectMode: '9:16',        // 9:16 | 16:9 | 1:1
    favoriteIds: [203, 381, 4785, 4545, 2501],
    customPresets: [],         // [{ uid, name, presetId, params, createdAt }]
    hdCredits: 5,              // Starter credits so user can try HD immediately
    totalExports: 0,
    spriteExports: 0,
    bgModesUsed: [],           // tracks 'green', 'blue', 'black'
    achievements: {},          // { [achievementId]: unlockedTimestamp }
    dailyReward: {
      lastClaimDate: null,     // YYYY-MM-DD
      streak: 0,
    },
    lastActiveAt: Date.now(),
    removeAdsOwned: false,     // USD 4.99 Remove Ads IAP permanent flag
    interstitialCooldownUntil: 0,
    exportsSinceInterstitial: 0,
  };
}

function migrate(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    dailyReward: { ...base.dailyReward, ...(raw.dailyReward || {}) },
    favoriteIds: Array.isArray(raw.favoriteIds) ? raw.favoriteIds : base.favoriteIds,
    customPresets: Array.isArray(raw.customPresets) ? raw.customPresets : [],
    bgModesUsed: Array.isArray(raw.bgModesUsed) ? raw.bgModesUsed : [],
    achievements: raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {},
  };
}

let state = createDefaultState();
const listeners = new Set();
let persistTimer = null;

export async function loadState() {
  try {
    let rawJson = null;
    if (Capacitor.isNativePlatform()) {
      const res = await Preferences.get({ key: STORAGE_KEY });
      rawJson = res.value;
    }
    if (!rawJson && typeof localStorage !== 'undefined') {
      rawJson = localStorage.getItem(STORAGE_KEY);
    }
    if (rawJson) {
      state = migrate(JSON.parse(rawJson));
    } else {
      state = createDefaultState();
    }
  } catch {
    state = createDefaultState();
  }
  return state;
}

export function getState() {
  return state;
}

function flushPersist() {
  const payload = JSON.stringify(state);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, payload);
    }
  } catch {
    // ignore storage quota edge cases
  }
  if (Capacitor.isNativePlatform()) {
    Preferences.set({ key: STORAGE_KEY, value: payload }).catch(() => {});
  }
}

export function updateState(updater, immediate = false) {
  const patch = typeof updater === 'function' ? updater(state) : updater;
  if (patch && typeof patch === 'object') {
    state = { ...state, ...patch };
  }
  if (immediate) {
    clearTimeout(persistTimer);
    flushPersist();
  } else {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(flushPersist, 180);
  }
  listeners.forEach((fn) => {
    try { fn(state); } catch { /* noop */ }
  });
  return state;
}

export function subscribeState(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function saveTouchTimestamp() {
  updateState({ lastActiveAt: Date.now() }, true);
}
