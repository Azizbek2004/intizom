export type QuestDifficulty = 'easy' | 'medium' | 'hard';
export type QuestCategory = 'time' | 'category' | 'streak' | 'social' | 'completion';

export interface HabitCompletion {
  id: string;
  habitId: string;
  userId: string;
  date: string;
  status: 'completed' | 'skipped' | 'missed' | 'forgiven';
  source: 'app' | 'bot';
  timestamp: any;
}

export interface Habit {
  id: string;
  category: string;
  isActive: boolean;
  currentStreak?: number;
}

export interface QuestContext {
  completedToday: HabitCompletion[];
  habits: Habit[];
  streak: number;
  hour: number;
  familyGroupId: string | null;
}

export interface QuestTemplate {
  id: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  descUz: string;
  descRu: string;
  descEn: string;
  difficulty: QuestDifficulty;
  category: QuestCategory;
  niyatReward: number;
  barakaReward: number;
  targetFn: (ctx: QuestContext) => number;  // total needed
  progressFn: (ctx: QuestContext) => number; // current progress
}

export const QUEST_TEMPLATES: QuestTemplate[] = [
  {
    id: 'morning_warrior',
    titleUz: 'Ertalab qahramoni',
    titleRu: 'Утренний воин',
    titleEn: 'Morning Warrior',
    descUz: 'Soat 09:00 gacha 3 ta odat bajaring',
    descRu: 'Выполните 3 привычки до 09:00',
    descEn: 'Complete 3 habits before 9:00 AM',
    difficulty: 'easy',
    category: 'time',
    niyatReward: 75,
    barakaReward: 1,
    targetFn: () => 3,
    progressFn: (ctx) => ctx.completedToday.filter(c =>
      c.status === 'completed' &&
      new Date(c.timestamp.seconds * 1000).getHours() < 9
    ).length,
  },
  {
    id: 'streak_guardian',
    titleUz: 'Streak himoyachisi',
    titleRu: 'Хранитель серии',
    titleEn: 'Streak Guardian',
    descUz: 'Bugun 5+ kunlik streakni saqlang',
    descRu: 'Сохраните серию из 5+ дней сегодня',
    descEn: 'Keep a 5+ day streak today',
    difficulty: 'medium',
    category: 'streak',
    niyatReward: 100,
    barakaReward: 0,
    targetFn: () => 1,
    progressFn: (ctx) => {
      const has5Streak = ctx.habits.some(h => (h as any).currentStreak >= 5);
      return has5Streak ? 1 : 0;
    },
  },
  {
    id: 'spiritual_day',
    titleUz: "Ruhiy kun",
    titleRu: 'Духовный день',
    titleEn: 'Spiritual Day',
    descUz: 'Barcha ruhiy odatlarni bajaring',
    descRu: 'Выполните все духовные привычки',
    descEn: 'Complete all spiritual habits',
    difficulty: 'medium',
    category: 'category',
    niyatReward: 120,
    barakaReward: 2,
    targetFn: (ctx) => ctx.habits.filter(h => (h as any).category === 'spiritual').length,
    progressFn: (ctx) => {
      const spiritualIds = new Set(ctx.habits.filter(h => (h as any).category === 'spiritual').map(h => h.id));
      return ctx.completedToday.filter(c => spiritualIds.has(c.habitId) && (c.status === 'completed' || c.status === 'forgiven')).length;
    },
  },
  {
    id: 'scholar_path',
    titleUz: 'Olim yo\'li',
    titleRu: 'Путь учёного',
    titleEn: "Scholar's Path",
    descUz: 'Barcha bilim odatlarini bajaring',
    descRu: 'Выполните все привычки обучения',
    descEn: 'Complete all learning habits',
    difficulty: 'medium',
    category: 'category',
    niyatReward: 150,
    barakaReward: 2,
    targetFn: (ctx) => ctx.habits.filter(h => (h as any).category === 'learning').length,
    progressFn: (ctx) => {
      const learningIds = new Set(ctx.habits.filter(h => (h as any).category === 'learning').map(h => h.id));
      return ctx.completedToday.filter(c => learningIds.has(c.habitId) && (c.status === 'completed' || c.status === 'forgiven')).length;
    },
  },
  {
    id: 'perfect_day_quest',
    titleUz: 'Mukammal kun',
    titleRu: 'Идеальный день',
    titleEn: 'Perfect Day',
    descUz: 'Bugun barcha odatlarni bajaring',
    descRu: 'Выполните все привычки сегодня',
    descEn: 'Complete all habits today',
    difficulty: 'hard',
    category: 'completion',
    niyatReward: 200,
    barakaReward: 3,
    targetFn: (ctx) => ctx.habits.filter(h => (h as any).isActive).length,
    progressFn: (ctx) => ctx.completedToday.filter(c => c.status === 'completed' || c.status === 'forgiven').length,
  },
  {
    id: 'health_hero',
    titleUz: "Sog'liq qahramoni",
    titleRu: 'Герой здоровья',
    titleEn: 'Health Hero',
    descUz: "Barcha sog'liq odatlarini bajaring",
    descRu: 'Выполните все привычки здоровья',
    descEn: 'Complete all health habits',
    difficulty: 'easy',
    category: 'category',
    niyatReward: 75,
    barakaReward: 1,
    targetFn: (ctx) => ctx.habits.filter(h => (h as any).category === 'health').length,
    progressFn: (ctx) => {
      const healthIds = new Set(ctx.habits.filter(h => (h as any).category === 'health').map(h => h.id));
      return ctx.completedToday.filter(c => healthIds.has(c.habitId) && (c.status === 'completed' || c.status === 'forgiven')).length;
    },
  },
];

export const WEEKLY_CHALLENGE: QuestTemplate = {
  id: 'perfect_week',
  titleUz: 'Mukammal hafta',
  titleRu: 'Идеальная неделя',
  titleEn: 'Perfect Week',
  descUz: '7 ketma-ket mukammal kun',
  descRu: '7 идеальных дней подряд',
  descEn: '7 perfect days in a row',
  difficulty: 'hard',
  category: 'completion',
  niyatReward: 500,
  barakaReward: 5,
  targetFn: () => 7,
  progressFn: (ctx) => 0, // evaluated from perfectDayStreak directly
};
