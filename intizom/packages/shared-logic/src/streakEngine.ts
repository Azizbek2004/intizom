// A day is "perfect" when ≥80% of expected habits are completed (matches statsCalculator).
export function evaluatePerfectDay(completedCount: number, expectedCount: number): boolean {
  if (expectedCount === 0) return true; // rest / frozen day — doesn't break streak
  return completedCount / expectedCount >= 0.8;
}

export function updatePerfectDayStreak(
  current: number,
  best: number,
  lastPerfectDate: string | null,
  todayStr: string,
  isPerfectToday: boolean
): { newCurrent: number; newBest: number; levelledWeek: boolean } {
  if (!isPerfectToday) {
    return { newCurrent: 0, newBest: best, levelledWeek: false };
  }

  // Derive yesterday from the supplied todayStr (not from new Date())
  const todayDate = new Date(`${todayStr}T12:00:00Z`);
  todayDate.setUTCDate(todayDate.getUTCDate() - 1);
  const yStr = todayDate.toISOString().slice(0, 10);

  const isConsecutive = lastPerfectDate === yStr || lastPerfectDate === todayStr;
  const newCurrent = isConsecutive ? current + 1 : 1;
  const newBest = Math.max(newCurrent, best);
  const levelledWeek = newCurrent > 0 && newCurrent % 7 === 0;

  return { newCurrent, newBest, levelledWeek };
}
