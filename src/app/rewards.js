import { getState, updateState } from './state.js';

export const DAILY_REWARD_LADDER = [
  { day: 1, credits: 2, label: 'Day 1' },
  { day: 2, credits: 3, label: 'Day 2' },
  { day: 3, credits: 3, label: 'Day 3' },
  { day: 4, credits: 4, label: 'Day 4' },
  { day: 5, credits: 4, label: 'Day 5' },
  { day: 6, credits: 5, label: 'Day 6' },
  { day: 7, credits: 8, label: 'Day 7' },
];

export const ACHIEVEMENTS_CATALOG = [
  {
    id: 'first_export',
    title: 'First Export',
    description: 'Save your first 3D VFX overlay to your device.',
    rewardCredits: 2,
    check: (s) => s.totalExports >= 1,
    progress: (s) => [Math.min(1, s.totalExports), 1],
  },
  {
    id: 'five_overlays',
    title: 'Studio Regular',
    description: 'Export 5 custom 3D overlays for video editing.',
    rewardCredits: 3,
    check: (s) => s.totalExports >= 5,
    progress: (s) => [Math.min(5, s.totalExports), 5],
  },
  {
    id: 'ten_overlays',
    title: '10 Overlays Saved',
    description: 'Build a personal library of 10 exported 3D VFX clips.',
    rewardCredits: 5,
    check: (s) => s.totalExports >= 10,
    progress: (s) => [Math.min(10, s.totalExports), 10],
  },
  {
    id: 'chroma_master',
    title: 'Chroma Master',
    description: 'Export overlays using Green, Blue, and Black backgrounds.',
    rewardCredits: 4,
    check: (s) => ['green', 'blue', 'black'].every((m) => s.bgModesUsed.includes(m)),
    progress: (s) => [['green', 'blue', 'black'].filter((m) => s.bgModesUsed.includes(m)).length, 3],
  },
  {
    id: 'custom_artisan',
    title: 'Custom Designer',
    description: 'Save 3 customized VFX recipes to your studio collection.',
    rewardCredits: 3,
    check: (s) => s.customPresets.length >= 3,
    progress: (s) => [Math.min(3, s.customPresets.length), 3],
  },
  {
    id: 'sprite_creator',
    title: 'Sprite Sheet Pro',
    description: 'Export a 4×4 transparent PNG sprite sheet.',
    rewardCredits: 3,
    check: (s) => s.spriteExports >= 1,
    progress: (s) => [Math.min(1, s.spriteExports), 1],
  },
];

function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function canClaimDailyReward() {
  const s = getState();
  return s.dailyReward.lastClaimDate !== todayKey();
}

export function getNextDailyRewardInfo() {
  const s = getState();
  const nextIndex = s.dailyReward.streak % DAILY_REWARD_LADDER.length;
  return {
    available: canClaimDailyReward(),
    streak: s.dailyReward.streak,
    currentStep: DAILY_REWARD_LADDER[nextIndex],
    ladder: DAILY_REWARD_LADDER,
  };
}

export function claimDailyReward(multiplier = 1) {
  if (!canClaimDailyReward()) return { claimed: false, credits: 0 };
  const s = getState();
  const idx = s.dailyReward.streak % DAILY_REWARD_LADDER.length;
  const amount = DAILY_REWARD_LADDER[idx].credits * (multiplier > 1 ? 2 : 1);
  updateState({
    hdCredits: s.hdCredits + amount,
    dailyReward: {
      lastClaimDate: todayKey(),
      streak: s.dailyReward.streak + 1,
    },
  }, true);
  return { claimed: true, credits: amount };
}

/**
 * Deterministic offline studio progression:
 * Earn 1 HD Export Credit for every 4 hours away (minimum 30 min away -> 1 credit, cap 6 credits).
 */
export function computeOfflineReward(now = Date.now()) {
  const s = getState();
  const elapsedMs = Math.max(0, now - (s.lastActiveAt || now));
  const elapsedMinutes = elapsedMs / 60_000;
  if (elapsedMinutes < 30) {
    return { eligible: false, credits: 0, elapsedMinutes: Math.floor(elapsedMinutes) };
  }
  const credits = Math.min(6, Math.max(1, Math.floor(elapsedMinutes / 240) + 1));
  return {
    eligible: true,
    credits,
    elapsedMinutes: Math.floor(elapsedMinutes),
  };
}

export function claimOfflineReward(credits, multiplier = 1) {
  const s = getState();
  const total = Math.max(1, credits) * (multiplier > 1 ? 2 : 1);
  updateState({
    hdCredits: s.hdCredits + total,
    lastActiveAt: Date.now(),
  }, true);
  return total;
}

export function evaluateAchievements() {
  const s = getState();
  const newlyUnlocked = [];
  const nextAchievements = { ...s.achievements };
  let bonusCredits = 0;

  for (const item of ACHIEVEMENTS_CATALOG) {
    if (!nextAchievements[item.id] && item.check(s)) {
      nextAchievements[item.id] = Date.now();
      bonusCredits += item.rewardCredits;
      newlyUnlocked.push(item);
    }
  }

  if (newlyUnlocked.length > 0) {
    updateState({
      achievements: nextAchievements,
      hdCredits: s.hdCredits + bonusCredits,
    }, true);
  }
  return newlyUnlocked;
}

export function recordCompletedExport({ bgMode, isSprite = false }) {
  const s = getState();
  const bgModesUsed = s.bgModesUsed.includes(bgMode)
    ? s.bgModesUsed
    : [...s.bgModesUsed, bgMode];
  updateState({
    totalExports: s.totalExports + 1,
    spriteExports: s.spriteExports + (isSprite ? 1 : 0),
    bgModesUsed,
    exportsSinceInterstitial: s.exportsSinceInterstitial + 1,
  }, true);
  return evaluateAchievements();
}
