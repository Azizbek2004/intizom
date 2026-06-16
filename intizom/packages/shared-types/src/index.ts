export interface FirestoreTimestamp {
  seconds: number;
  nanoseconds: number;
}

export type HabitCategory = 'spiritual' | 'health' | 'learning' | 'work' | 'family';

export type PrayerWindow = 
  | 'afterFajr' 
  | 'afterDhuhr' 
  | 'afterAsr' 
  | 'afterMaghrib' 
  | 'afterIsha'
  | 'beforeFajr' 
  | 'beforeMaghrib'
  | 'beforeIsha'
  | 'afterSunrise';

export type GroupType = 'family' | 'friends' | 'public';

export type ProductType = 'mercyToken' | 'shieldToken' | 'subscription' | 'ramadanPack';

export interface UserStats {
  totalCompleted: number;
  currentStreak: number;
  bestStreak: number;
  totalXP?: number;
}

export interface PlanEvent {
  id: string;
  userId: string;
  title: string;
  description?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  isAllDay: boolean;
  createdAt: FirestoreTimestamp;
}

export interface User {
  uid: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  language: 'uz' | 'ru' | 'en';
  prayerSchool: 'hanafi' | 'shafi';
  city?: string | null;
  restDays: number[]; // 0 = Sunday, 1 = Monday, etc.
  timezone: string;
  weekStart: 'monday' | 'sunday';
  stats: UserStats;
  createdAt: FirestoreTimestamp;
  telegramId?: string | null;
  onboardingCompleted: boolean;
  sickModeUntil?: FirestoreTimestamp | null;
  vacationMode?: {
    start: FirestoreTimestamp;
    end: FirestoreTimestamp;
  } | null;
  subscriptionStatus?: 'active' | 'inactive';
  subscriptionExpiresAt?: FirestoreTimestamp | null;
  economy?: {
    niyatPoints: number;
    seasonNP: number;
    baraka: number;
    totalBaraka: number;
    lastEconomyUpdate?: FirestoreTimestamp;
    /** Active season id when seasonNP was last updated; drives season rollover. */
    seasonId?: string | null;
  };
}

export interface HabitSchedule {
  frequency: 'daily' | 'weekly' | 'interval';
  days?: number[]; // Required if frequency is weekly
  intervalDays?: number; // Required if frequency is interval
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'exact' | 'anytime';
  exactTime?: string; // Format: "HH:MM", required if timeOfDay is exact
  prayerWindow?: PrayerWindow | null; // Mutually exclusive with exactTime
}

export interface Habit {
  id: string;
  userId: string;
  title: string; // Max 100
  description?: string; // Max 500
  icon: string; // Predefined icon names e.g., 'book', 'dumbbell'
  color: string; // Hex color string
  category: HabitCategory;
  schedule: HabitSchedule;
  isActive: boolean;
  createdAt: FirestoreTimestamp;
  syncedAt?: FirestoreTimestamp;
}

export interface HabitCompletion {
  id: string; // Format: `${userId}_${habitId}_${date}`
  habitId: string;
  userId: string;
  date: string; // Format: YYYY-MM-DD
  status: 'completed' | 'skipped' | 'missed' | 'forgiven';
  source: 'app' | 'bot';
  timestamp: FirestoreTimestamp;
}

export interface Event {
  id: string;
  userId: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: FirestoreTimestamp;
}

export interface ConsistencyLog {
  id: string; // Format: `${userId}_${year}_${month}`
  userId: string;
  year: number;
  month: number;
  completedCount: number;
  expectedCount: number;
  score: number; // monthly percentage
  updatedAt: FirestoreTimestamp;
}

export interface UserInventory {
  userId: string;
  mercyTokens: number;
  shieldTokens: number;
  /** Bot-only paid feature grants (Admin SDK). Clients may never write this. */
  unlockedFeatures: string[];
  lastTokenRefresh: FirestoreTimestamp;
}

export interface ChallengeMeta {
  challengeType: '3-day-streak' | 'habit-duel';
  habitId?: string | null;
  startDate: FirestoreTimestamp;
  endDate: FirestoreTimestamp;
  status: 'active' | 'completed' | 'failed';
  progress: Record<string, number>;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  type: GroupType;
  ownerId: string;
  members: string[]; // User IDs
  inviteCode: string;
  createdAt: FirestoreTimestamp;
  challengeMeta?: ChallengeMeta;
}

/** Lookup doc at groupInvites/{code} — required by Firestore rules for join-by-code. */
export interface GroupInvite {
  groupId: string;
  createdBy: string;
}

export interface GroupActivity {
  id: string; // Format: `${groupId}_${userId}_${weekStartDate}`
  groupId: string;
  userId: string;
  weekStartDate: string; // Format: YYYY-MM-DD
  completedCount: number;
  expectedCount: number;
  score: number;
  updatedAt: FirestoreTimestamp;
}

/** Public, minimal mirror of a user's display identity for group leaderboards. */
export interface PublicProfile {
  uid: string;
  name: string;
  rankId: string;
  rankEmoji: string;
  seasonNP: number;
  updatedAt: FirestoreTimestamp;
}

/**
 * Idempotent record that a habit completion was rewarded (docId =
 * `${uid}_${habitId}_${date}`). Its existence means the economy/stats award for
 * that habit-day was already paid, so re-marking the same habit complete (e.g.
 * un-toggling and re-toggling) can never double-pay.
 */
export interface CompletionClaim {
  id: string;
  userId: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  niyatAwarded: number;
  barakaAwarded: number;
  claimedAt: FirestoreTimestamp;
}

/** Idempotent record of a claimed daily quest (docId = `${uid}_${date}_${questId}`). */
export interface QuestClaim {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  questId: string;
  niyatAwarded: number;
  barakaAwarded: number;
  claimedAt: FirestoreTimestamp;
}

export interface Purchase {
  id: string;
  userId: string;
  productId: string;
  productType: ProductType;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed';
  timestamp: FirestoreTimestamp;
}

export interface PendingOrder {
  orderId: string;
  userId: string;
  productId: string;
  title: string;
  priceUZS: number;
  status: 'pending' | 'fulfilled' | 'cancelled';
  telegramUsername?: string | null;
  createdAt: FirestoreTimestamp;
  fulfilledAt?: FirestoreTimestamp | null;
  fulfilledBy?: string | null;
}

export interface PrayerTime {
  city: string;
  date: string; // Format: YYYY-MM-DD
  times: {
    fajr: string;
    sunrise: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
  };
  method: string;
  school: 'hanafi' | 'shafi';
}
