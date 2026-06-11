export const COMBO_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours

export function getComboMultiplier(chain: number): number {
  if (chain >= 8) return 2.5;
  if (chain >= 5) return 1.9;
  if (chain >= 4) return 1.6;
  if (chain >= 3) return 1.4;
  if (chain >= 2) return 1.2;
  return 1.0;
}

export function updateCombo(params: {
  currentChain: number;
  lastCompletionTime: number | null;
  nowMs: number;
  isPrayerAnchoredHabit: boolean;
  completedWithinPrayerWindow: boolean;
}): {
  newChain: number;
  newMultiplier: number;
  prayerBonus: number;   // flat NP bonus, 0 or 15
  morningRushBonus: number;  // flat NP bonus, 0 or 30
  broken: boolean;
} {
  const timeSinceLast = params.lastCompletionTime
    ? params.nowMs - params.lastCompletionTime
    : null;

  // Break combo if gap > 2 hours
  const broken = timeSinceLast !== null && timeSinceLast > COMBO_TIMEOUT_MS;
  const newChain = broken ? 1 : params.currentChain + 1;
  const newMultiplier = getComboMultiplier(newChain);

  // Blessed combo: prayer-anchored habit within window
  const prayerBonus = (params.isPrayerAnchoredHabit && params.completedWithinPrayerWindow) ? 15 : 0;

  // Morning rush: 3+ completions before 09:00
  const hour = new Date(params.nowMs).getHours();
  const morningRushBonus = (newChain === 3 && hour < 9) ? 30 : 0;

  return { newChain, newMultiplier, prayerBonus, morningRushBonus, broken };
}
