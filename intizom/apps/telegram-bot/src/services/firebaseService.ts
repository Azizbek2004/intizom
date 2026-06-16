import { db } from '../config/firebase';
import * as admin from 'firebase-admin';
import { resolveHabitSchedule, awardForCompletion, completionClaimId } from '@intizom/shared-logic';
import { User, Habit, HabitCompletion, UserInventory, ConsistencyLog, PendingOrder } from '@intizom/shared-types';

// Shared monthly-rollup schema: monthlyCompletions/{userId}_{YYYY-MM}
// with nested  days[dateStr][habitId] = HabitCompletion
// MUST match apps/mobile/src/services/trackingService.ts exactly.

function monthDocId(userId: string, dateStr: string): string {
  return `${userId}_${dateStr.substring(0, 7)}`;
}

export const firebaseService = {
  async getUserByTelegramId(telegramId: string): Promise<User | null> {
    const snap = await db.collection('users').where('telegramId', '==', telegramId).limit(1).get();
    if (snap.empty) return null;
    return snap.docs[0].data() as User;
  },

  async getTodayHabits(user: User, date: Date = new Date()): Promise<Habit[]> {
    const habitsSnap = await db
      .collection('habits')
      .where('userId', '==', user.uid)
      .where('isActive', '==', true)
      .get();

    const habits: Habit[] = [];
    habitsSnap.forEach((doc) => habits.push(doc.data() as Habit));

    return habits.filter((habit) =>
      resolveHabitSchedule({
        schedule: habit.schedule,
        date,
        restDays: user.restDays || [],
        createdAt: habit.createdAt,
      }).isDue
    );
  },

  // Reads from the monthlyCompletions rollup (same as mobile app).
  async getCompletions(userId: string, dateStr: string): Promise<HabitCompletion[]> {
    const docId = monthDocId(userId, dateStr);
    const snap = await db.collection('monthlyCompletions').doc(docId).get();
    if (!snap.exists) return [];
    const days = snap.data()?.days || {};
    const dayData = days[dateStr] || {};
    return Object.values(dayData) as HabitCompletion[];
  },

  // Writes to the monthlyCompletions rollup — consistent with the mobile app.
  async setCompletionStatus(
    userId: string,
    habitId: string,
    dateStr: string,
    status: 'completed' | 'skipped' | 'missed' | 'forgiven'
  ): Promise<void> {
    const docId = monthDocId(userId, dateStr);
    const now = new Date();

    const completion: HabitCompletion = {
      id: `${userId}_${habitId}_${dateStr}`,
      habitId,
      userId,
      date: dateStr,
      status,
      source: 'bot',
      timestamp: {
        seconds: Math.floor(now.getTime() / 1000),
        nanoseconds: (now.getTime() % 1000) * 1_000_000,
      },
    };

    await db
      .collection('monthlyCompletions')
      .doc(docId)
      .set(
        { userId, days: { [dateStr]: { [habitId]: completion } } },
        { merge: true }
      );

    // Economy award — uses the SAME shared award engine as mobile & web so NP/Baraka
    // are identical regardless of which surface marked the habit complete.
    //
    // Idempotency: gated on a per-(user, habit, day) completionClaims doc inside a
    // transaction. The Admin SDK bypasses security rules, so the create-only guard
    // is enforced here instead — re-marking the same habit complete never re-pays.
    if (status === 'completed') {
      const claimRef = db
        .collection('completionClaims')
        .doc(completionClaimId(userId, habitId, dateStr));
      const userRef = db.collection('users').doc(userId);
      const habitRef = db.collection('habits').doc(habitId);

      await db.runTransaction(async (tx) => {
        const claimSnap = await tx.get(claimRef);
        if (claimSnap.exists) return; // already rewarded for this habit-day

        const [userSnap, habitSnap] = await Promise.all([tx.get(userRef), tx.get(habitRef)]);
        const user = userSnap.data() as User | undefined;
        const habit = habitSnap.data() as Habit | undefined;

        const isPrayerAnchored = !!habit?.schedule?.prayerWindow;
        const reward = awardForCompletion({
          uid: userId,
          habitId,
          targetDateStr: dateStr,
          userStats: {
            currentStreak: user?.stats?.currentStreak || 0,
            bestStreak: user?.stats?.bestStreak || 0,
            totalCompleted: user?.stats?.totalCompleted || 0,
          },
          comboChain: 1, // bot has no combo session — matches web simplification
          isRamadan: false,
          isPrayerAnchored,
          completedWithinPrayerWindow: isPrayerAnchored,
          habitCategory: habit?.category || 'spiritual',
        });

        tx.set(claimRef, {
          id: claimRef.id,
          userId,
          habitId,
          date: dateStr,
          niyatAwarded: reward.niyat,
          barakaAwarded: reward.baraka,
          claimedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        tx.set(
          userRef,
          {
            stats: { totalCompleted: admin.firestore.FieldValue.increment(1) },
            economy: {
              niyatPoints: admin.firestore.FieldValue.increment(reward.niyat),
              seasonNP: admin.firestore.FieldValue.increment(reward.niyat),
              baraka: admin.firestore.FieldValue.increment(reward.baraka),
              totalBaraka: admin.firestore.FieldValue.increment(reward.baraka > 0 ? reward.baraka : 0),
              lastEconomyUpdate: admin.firestore.FieldValue.serverTimestamp(),
            },
          },
          { merge: true }
        );
      });
    }
  },

  async getUserInventory(userId: string): Promise<UserInventory | null> {
    const snap = await db.collection('userInventory').doc(userId).get();
    if (!snap.exists) return null;
    return snap.data() as UserInventory;
  },

  async getConsistencyLog(userId: string, year: number, month: number): Promise<ConsistencyLog | null> {
    const logId = `${userId}_${year}_${month}`;
    const snap = await db.collection('consistencyLogs').doc(logId).get();
    if (!snap.exists) return null;
    return snap.data() as ConsistencyLog;
  },

  async linkTelegramAccount(
    code: string,
    telegramId: string,
    telegramUsername?: string
  ): Promise<{ success: boolean; user?: User }> {
    const linkSnap = await db
      .collection('telegramLinks')
      .where('code', '==', code.trim())
      .limit(1)
      .get();

    if (linkSnap.empty) return { success: false };

    const linkDoc = linkSnap.docs[0];
    const linkData = linkDoc.data();

    // Check TTL via expiresAt field (set by mobile app)
    if (linkData.expiresAt?.seconds && linkData.expiresAt.seconds < Math.floor(Date.now() / 1000)) {
      await linkDoc.ref.delete();
      return { success: false };
    }

    const { userId } = linkData;
    const userRef = db.collection('users').doc(userId);
    await userRef.update({
      telegramId: telegramId.toString(),
      telegramUsername: telegramUsername || null,
    });

    const userSnap = await userRef.get();
    await linkDoc.ref.delete();

    return { success: true, user: userSnap.data() as User };
  },

  // ─── Admin order management ────────────────────────────────────────────────

  async getPendingOrders(): Promise<PendingOrder[]> {
    const snap = await db
      .collection('pendingOrders')
      .where('status', '==', 'pending')
      .orderBy('createdAt', 'asc')
      .limit(20)
      .get();
    return snap.docs.map((d) => d.data() as PendingOrder);
  },

  async fulfillOrder(
    orderId: string,
    adminTelegramId: string
  ): Promise<{ success: boolean; error?: string; order?: PendingOrder }> {
    const orderRef = db.collection('pendingOrders').doc(orderId);
    const orderSnap = await orderRef.get();

    if (!orderSnap.exists) return { success: false, error: 'Order not found.' };
    const order = orderSnap.data() as PendingOrder;
    if (order.status !== 'pending') return { success: false, error: `Order already ${order.status}.` };

    await applyProductGrant(order.userId, order.productId);

    await orderRef.update({
      status: 'fulfilled',
      fulfilledAt: admin.firestore.FieldValue.serverTimestamp(),
      fulfilledBy: adminTelegramId,
    });

    return { success: true, order };
  },

  async manualGrant(userId: string, productId: string, days?: number): Promise<boolean> {
    try {
      await applyProductGrant(userId, productId, days);
      return true;
    } catch {
      return false;
    }
  },
};

// ─── Product grant logic ──────────────────────────────────────────────────────

const TOKEN_GRANTS: Record<string, number> = {
  mercy_token_1: 1,
  mercy_token_pack_5: 5,
};

const FEATURE_GRANTS: Record<string, string> = {
  family_circle_unlock: 'family_circle_unlock',
  export_pack: 'export_pack',
  theme_pack_islamic: 'theme_pack_islamic',
};

async function applyProductGrant(userId: string, productId: string, subscriptionDays?: number) {
  const tokenAmount = TOKEN_GRANTS[productId];
  if (tokenAmount !== undefined) {
    await db
      .collection('userInventory')
      .doc(userId)
      .set(
        { mercyTokens: admin.firestore.FieldValue.increment(tokenAmount) },
        { merge: true }
      );
    return;
  }

  const featureKey = FEATURE_GRANTS[productId];
  if (featureKey) {
    await db
      .collection('userInventory')
      .doc(userId)
      .set(
        { unlockedFeatures: admin.firestore.FieldValue.arrayUnion(featureKey) },
        { merge: true }
      );
    return;
  }

  if (productId === 'subscription' || productId.startsWith('subscription_')) {
    const days = subscriptionDays ?? 30;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);
    await db
      .collection('users')
      .doc(userId)
      .set(
        {
          subscriptionStatus: 'active',
          subscriptionExpiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
        },
        { merge: true }
      );
    return;
  }

  throw new Error(`Unknown productId: ${productId}`);
}
