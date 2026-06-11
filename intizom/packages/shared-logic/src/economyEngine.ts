import { getActiveSeason, getSeasonMultiplier } from './seasons';

export function calculateNiyatReward(params: {
  baseXP: number;
  streakDays: number;
  comboChain: number;
  isRamadan: boolean;
  isPrayerAnchored: boolean;
  completedWithinPrayerWindow: boolean;
  habitCategory: string;
}): { niyat: number; baraka: number; breakdown: string[] } {
  // 1. Streak multiplier
  let streakMult = 1.0;
  if (params.streakDays >= 100) streakMult = 3.0;
  else if (params.streakDays >= 30) streakMult = 2.0;
  else if (params.streakDays >= 7) streakMult = 1.5;

  // 2. Combo multiplier
  let comboMult = 1.0;
  if (params.comboChain >= 8) comboMult = 2.5;
  else if (params.comboChain >= 5) comboMult = 1.9;
  else if (params.comboChain >= 4) comboMult = 1.6;
  else if (params.comboChain >= 3) comboMult = 1.4;
  else if (params.comboChain >= 2) comboMult = 1.2;

  // 3. Season multiplier
  const activeSeason = getActiveSeason(new Date(), params.isRamadan);
  const seasonMult = getSeasonMultiplier(activeSeason, params.habitCategory);

  // 4. Base NP
  let niyat = Math.round(params.baseXP * streakMult * comboMult * seasonMult);

  // 5. Prayer window bonus
  if (params.isPrayerAnchored && params.completedWithinPrayerWindow) {
    niyat += 10;
  }

  // 6. Baraka is awarded via awardPerfectDay / awardMilestone, not every completion
  const baraka = 0;

  const breakdown = [
    `Base: ${params.baseXP}`,
    streakMult > 1.0 ? `Streak: ×${streakMult}` : '',
    comboMult > 1.0 ? `Combo: ×${comboMult}` : '',
    seasonMult > 1.0 ? `${activeSeason?.nameUz || 'Season'}: ×${seasonMult}` : '',
    params.completedWithinPrayerWindow ? `+10 prayer bonus` : '',
  ].filter(Boolean);

  return { niyat, baraka, breakdown };
}

export function awardForCompletion(params: {
  uid: string;
  habitId: string;
  targetDateStr: string;
  userStats: { currentStreak: number; bestStreak: number; totalCompleted: number };
  comboChain: number;
  isRamadan: boolean;
  isPrayerAnchored: boolean;
  completedWithinPrayerWindow: boolean;
  habitCategory: string;
}): { niyat: number; baraka: number; isPerfectDayBaraka: boolean } {
  const reward = calculateNiyatReward({
    baseXP: 10,
    streakDays: params.userStats.currentStreak,
    comboChain: params.comboChain,
    isRamadan: params.isRamadan,
    isPrayerAnchored: params.isPrayerAnchored,
    completedWithinPrayerWindow: params.completedWithinPrayerWindow,
    habitCategory: params.habitCategory,
  });

  let niyat = reward.niyat;
  let baraka = 0;
  let isPerfectDayBaraka = false;

  // Streak milestones for Baraka
  const streak = params.userStats.currentStreak;
  if (streak === 7) baraka = 2;
  else if (streak === 30) baraka = 5;
  else if (streak === 100) baraka = 10;

  return { niyat, baraka, isPerfectDayBaraka };
}

