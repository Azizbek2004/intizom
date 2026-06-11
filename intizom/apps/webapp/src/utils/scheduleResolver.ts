import { Habit } from '@intizom/shared-types';
import { resolveHabitSchedule } from '@intizom/shared-logic';

// Delegate the "is this habit due today?" decision to the shared engine so the
// web app, mobile app and bot always agree.
export function isHabitDueToday(habit: Habit, date: Date, restDays: number[]): boolean {
  return resolveHabitSchedule({
    schedule: habit.schedule,
    date,
    restDays,
    createdAt: habit.createdAt,
  }).isDue;
}

export function getTimeSlot(habit: Habit): string {
  const { schedule } = habit;
  if (schedule.prayerWindow) return '🕌 Prayer';
  if (schedule.timeOfDay === 'morning') return '🌅 Morning';
  if (schedule.timeOfDay === 'afternoon') return '☀️ Afternoon';
  if (schedule.timeOfDay === 'evening') return '🌙 Evening';
  if (schedule.timeOfDay === 'exact' && schedule.exactTime) return `⏰ ${schedule.exactTime}`;
  return '📋 Anytime';
}
