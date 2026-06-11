import { HabitSchedule, FirestoreTimestamp } from '@intizom/shared-types';

export interface ResolvedSchedule {
  isDue: boolean;
  timeSlot: 'morning' | 'afternoon' | 'evening' | 'prayer' | 'anytime' | 'exact';
  exactTimeStr?: string;
}

export function resolveHabitSchedule(params: {
  schedule: HabitSchedule;
  date: Date;
  restDays: number[];
  createdAt: FirestoreTimestamp;
}): ResolvedSchedule {
  const { schedule, date, restDays, createdAt } = params;
  const dayOfWeek = date.getDay(); // 0 = Sunday, 1 = Monday, etc.

  // 1. If date is configured as a rest day, habit is NOT expected
  if (restDays.includes(dayOfWeek)) {
    return { isDue: false, timeSlot: 'anytime' };
  }

  let isDue = false;

  // 2. Check frequency
  if (schedule.frequency === 'daily') {
    isDue = true;
  } else if (schedule.frequency === 'weekly') {
    isDue = schedule.days?.includes(dayOfWeek) || false;
  } else if (schedule.frequency === 'interval') {
    const start = new Date(createdAt.seconds * 1000);
    start.setHours(0, 0, 0, 0);
    const target = new Date(date);
    target.setHours(0, 0, 0, 0);
    
    const diffTime = Math.abs(target.getTime() - start.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    const interval = schedule.intervalDays || 1;
    isDue = diffDays % interval === 0;
  }

  // Determine timeslot
  let timeSlot: ResolvedSchedule['timeSlot'] = 'anytime';
  if (schedule.prayerWindow) {
    timeSlot = 'prayer';
  } else if (schedule.timeOfDay === 'morning') {
    timeSlot = 'morning';
  } else if (schedule.timeOfDay === 'afternoon') {
    timeSlot = 'afternoon';
  } else if (schedule.timeOfDay === 'evening') {
    timeSlot = 'evening';
  } else if (schedule.timeOfDay === 'exact') {
    timeSlot = 'exact';
  }

  return {
    isDue,
    timeSlot,
    exactTimeStr: schedule.exactTime,
  };
}
