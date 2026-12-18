import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdSize,
  BannerAdPosition,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import { getState, updateState } from './state.js';

/**
 * Centralized AdMob & IAP configuration.
 * Switch USE_PRODUCTION_ADS to true and replace PROD IDs right before Google Play release.
 */
export const AdConfig = {
  USE_PRODUCTION_ADS: false,
  IAP_PRODUCT_REMOVE_ADS: 'remove_ads_499',
  IAP_PRICE_LABEL: '$4.99',
  INTERSTITIAL_COOLDOWN_MS: 90_000,   // Fair 90-second cooldown
  EXPORTS_PER_INTERSTITIAL: 2,        // Never show on first export; every 2nd completed export
  TEST_IDS: {
    androidBanner: 'ca-app-pub-3940256099942544/6300978111',
    androidInterstitial: 'ca-app-pub-3940256099942544/1033173712',
    androidRewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
  PROD_IDS: {
    androidBanner: 'ca-app-pub-XXXXXXXXXXXXXXXX/BBBBBBBBBB',
    androidInterstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/IIIIIIIIII',
    androidRewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/RRRRRRRRRR',
  },
};

function getAdIds() {
  return AdConfig.USE_PRODUCTION_ADS ? AdConfig.PROD_IDS : AdConfig.TEST_IDS;
}

let admobReady = false;
let bannerVisible = false;
let interstitialLoaded = false;
let rewardedLoaded = false;

export function isProUnlocked() {
  return Boolean(getState().removeAdsOwned);
}

export async function initMonetization() {
  if (!Capacitor.isNativePlatform()) {
    admobReady = false;
    return;
  }
  try {
    await AdMob.initialize({
      initializeForTesting: !AdConfig.USE_PRODUCTION_ADS,
    });
    admobReady = true;
    if (!isProUnlocked()) {
      await showPolicySafeBanner();
      preloadInterstitial();
    }
    preloadRewarded();
  } catch {
    admobReady = false;
  }
}

/**
 * Shows a policy-compliant bottom banner positioned above the Android native navigation bar.
 */
export async function showPolicySafeBanner() {
  if (!admobReady || isProUnlocked() || bannerVisible) return;
  try {
    await AdMob.showBanner({
      adId: getAdIds().androidBanner,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: !AdConfig.USE_PRODUCTION_ADS,
    });
    bannerVisible = true;
    document.documentElement.classList.add('has-native-banner');
  } catch {
    bannerVisible = false;
  }
}

export async function hideBanner() {
  document.documentElement.classList.remove('has-native-banner');
  if (!admobReady || !bannerVisible) return;
  try {
    await AdMob.removeBanner();
  } catch {
    // noop
  }
  bannerVisible = false;
}

async function preloadInterstitial() {
  if (!admobReady || isProUnlocked()) return;
  try {
    await AdMob.prepareInterstitial({
      adId: getAdIds().androidInterstitial,
      isTesting: !AdConfig.USE_PRODUCTION_ADS,
    });
    interstitialLoaded = true;
  } catch {
    interstitialLoaded = false;
  }
}

/**
 * Policy-compliant interstitial: ONLY called AFTER a completed export,
 * never interrupts editing, respects fair cooldown & export cadence.
 */
export async function maybeShowPostExportInterstitial() {
  if (isProUnlocked()) return false;
  const s = getState();
  const now = Date.now();
  if (now < (s.interstitialCooldownUntil || 0)) return false;
  if (s.exportsSinceInterstitial < AdConfig.EXPORTS_PER_INTERSTITIAL) return false;

  updateState({
    exportsSinceInterstitial: 0,
    interstitialCooldownUntil: now + AdConfig.INTERSTITIAL_COOLDOWN_MS,
  }, true);

  if (!admobReady || !interstitialLoaded) {
    preloadInterstitial();
    return false;
  }

  try {
    await AdMob.showInterstitial();
    interstitialLoaded = false;
    preloadInterstitial();
    return true;
  } catch {
    interstitialLoaded = false;
    preloadInterstitial();
    return false;
  }
}

async function preloadRewarded() {
  if (!admobReady) return;
  try {
    await AdMob.prepareRewardVideoAd({
      adId: getAdIds().androidRewarded,
      isTesting: !AdConfig.USE_PRODUCTION_ADS,
    });
    rewardedLoaded = true;
  } catch {
    rewardedLoaded = false;
  }
}

/**
 * Opt-in Rewarded Ad for HD Export, Batch Sprite Export, or 2x Daily/Offline Credits.
 * Returns { rewarded: boolean, reason?: string }.
 */
export async function showOptInRewardedAd() {
  if (!Capacitor.isNativePlatform()) {
    // Clean web preview simulation (short 1.2s wait) so desktop/web QA can test rewarded flows
    await new Promise((r) => setTimeout(r, 900));
    return { rewarded: true, simulated: true };
  }
  if (!admobReady) {
    return { rewarded: false, reason: 'Ad service is warming up. Please try again in a moment.' };
  }

  try {
    if (!rewardedLoaded) {
      await preloadRewarded();
    }
    let earned = false;
    const listener = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      earned = true;
    });
    try {
      await AdMob.showRewardVideoAd();
    } finally {
      listener?.remove?.();
      rewardedLoaded = false;
      preloadRewarded();
    }
    return { rewarded: earned };
  } catch {
    rewardedLoaded = false;
    preloadRewarded();
    return { rewarded: false, reason: 'No rewarded ad available right now.' };
  }
}

/**
 * Purchase Remove Ads IAP (USD 4.99 — remove_ads_499).
 * Uses native Android Google Play Billing bridge when installed in WebView,
 * with clean persistent state update and Restore Purchases support.
 */
export async function purchaseRemoveAds() {
  const billing = typeof window !== 'undefined' ? window.ChromaFXBilling : null;
  if (billing?.purchase) {
    const res = await billing.purchase(AdConfig.IAP_PRODUCT_REMOVE_ADS);
    if (!res?.purchased) {
      return { success: false, message: res?.message || 'Purchase was cancelled.' };
    }
  } else if (Capacitor.isNativePlatform()) {
    // Native Play Billing bridge hook ready for Google Play Console product `remove_ads_499`
    return {
      success: false,
      message: 'Connect Google Play Console billing for product ID remove_ads_499 to process live transactions.',
    };
  }

  updateState({ removeAdsOwned: true }, true);
  await hideBanner();
  return {
    success: true,
    message: 'Remove Ads activated! All ads removed and unlimited 1080p 60fps HD exports unlocked.',
  };
}

export async function restorePurchases() {
  const billing = typeof window !== 'undefined' ? window.ChromaFXBilling : null;
  if (billing?.restore) {
    const res = await billing.restore();
    if (res?.ownedProducts?.includes(AdConfig.IAP_PRODUCT_REMOVE_ADS)) {
      updateState({ removeAdsOwned: true }, true);
      await hideBanner();
      return { restored: true, message: 'Purchases restored! Remove Ads & Unlimited HD are active.' };
    }
    return { restored: false, message: 'No previous Remove Ads purchase found on this account.' };
  }

  if (getState().removeAdsOwned) {
    await hideBanner();
    return { restored: true, message: 'Remove Ads & Unlimited HD are already active on this device.' };
  }
  return { restored: false, message: 'No prior purchase found to restore.' };
}
