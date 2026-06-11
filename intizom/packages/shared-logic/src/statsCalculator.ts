import { resolveHabitSchedule } from './scheduleResolver';
import { Habit, HabitCompletion, User } from '@intizom/shared-types';

// PURE stats computation — no Firebase, no IO. Each app supplies the data and
// performs its own reads/writes. This keeps @intizom/shared-logic free of any
// platform-specific (React Native / Admin / Web) Firestore dependency.

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

export function dateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface ComputeStatsInput {
  user: Pick<User, 'restDays' | 'sickModeUntil' | 'vacationMode' | 'stats'>;
  habits: Habit[];
  completions: HabitCompletion[];
  now?: Date;
  lookbackDays?: number;
}

export interface ComputeStatsResult {
  totalCompleted: number;
  currentStreak: number;
  bestStreak: number;
  year: number;
  month: number;
  monthCompleted: number;
  monthExpected: number;
  monthScore: number;
}

export function computeUserStats(input: ComputeStatsInput): ComputeStatsResult {
  const { user, habits, completions } = input;
  const now = input.now ?? new Date();
  const lookbackDays = input.lookbackDays ?? 90;

  const totalCompleted = completions.filter((c) => c.status === 'completed').length;

  const byDate: Record<string, HabitCompletion[]> = {};
  for (const comp of completions) {
    (byDate[comp.date] ??= []).push(comp);
  }

  const dates: string[] = [];
  for (let i = lookbackDays; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    dates.push(dateKey(d));
  }

  const isSickAt = (ms: number) =>
    !!user.sickModeUntil && user.sickModeUntil.seconds * 1000 > ms;
  const isVacationAt = (ms: number) => {
    if (!user.vacationMode) return false;
    return (
      ms >= user.vacationMode.start.seconds * 1000 &&
      ms <= user.vacationMode.end.seconds * 1000
    );
  };

  const dailyStatus: Record<
    string,
    { expected: number; completed: number; success: boolean; skip: boolean }
  > = {};

  for (const dateStr of dates) {
    const dateObj = new Date(`${dateStr}T12:00:00+05:00`);
    const ms = dateObj.getTime();

    if (isSickAt(ms) || isVacationAt(ms)) {
      dailyStatus[dateStr] = { expected: 0, completed: 0, success: true, skip: true };
      continue;
    }

    const dow = dateObj.getDay();
    if ((user.restDays || []).includes(dow)) {
      dailyStatus[dateStr] = { expected: 0, completed: 0, success: true, skip: true };
      continue;
    }

    let expected = 0;
    for (const habit of habits) {
      const { isDue } = resolveHabitSchedule({
        schedule: habit.schedule,
        date: dateObj,
        restDays: user.restDays || [],
        createdAt: habit.createdAt,
      });
      if (isDue) expected++;
    }

    const dayCompletions = byDate[dateStr] || [];
    const completed = dayCompletions.filter(
      (c) => c.status === 'completed' || c.status === 'forgiven'
    ).length;

    // ≥80% of expected counts as a successful day (spec-aligned)
    const success = expected === 0 || completed / expected >= 0.8;

    dailyStatus[dateStr] = { expected, completed, success, skip: false };
  }

  const todayStr = dateKey(now);
  let bestStreak = 0;
  let runningStreak = 0;

  for (const dateStr of dates) {
    const s = dailyStatus[dateStr];
    if (s.skip || s.expected === 0) continue;

    if (s.success) {
      runningStreak++;
      if (runningStreak > bestStreak) bestStreak = runningStreak;
    } else if (dateStr !== todayStr) {
      runningStreak = 0;
    }
  }
  const currentStreak = runningStreak;
  const finalBest = Math.max(bestStreak, user.stats?.bestStreak || 0);

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  let monthExpected = 0;
  let monthCompleted = 0;

  for (const dateStr of dates) {
    const d = new Date(`${dateStr}T12:00:00`);
    if (d.getFullYear() === year && d.getMonth() + 1 === month) {
      const s = dailyStatus[dateStr];
      monthExpected += s.expected;
      monthCompleted += s.completed;
    }
  }

  const monthScore = monthExpected > 0 ? (monthCompleted / monthExpected) * 100 : 0;

  return {
    totalCompleted,
    currentStreak,
    bestStreak: finalBest,
    year,
    month,
    monthCompleted,
    monthExpected,
    monthScore,
  };
}
