import { useState, useEffect, useRef, useMemo } from 'react';
import {
  doc, collection, query, where, onSnapshot, getDoc,
  setDoc, updateDoc, deleteDoc, addDoc, deleteField, increment, serverTimestamp,
  arrayUnion, arrayRemove, documentId,
} from 'firebase/firestore';
import type { User as FirebaseAuthUser } from 'firebase/auth';
import { db } from '../lib/firebase';
import {
  awardForCompletion, generateInviteCode, getRankFromNP,
  weekStartKey, computeWeekScore, questClaimId, completionClaimId, deriveChallengeProgress,
  computeSeasonRollover, activeSeasonId,
} from '@intizom/shared-logic';
import {
  Habit, HabitCompletion, User, ConsistencyLog, UserInventory,
  PlanEvent, Group, GroupType, GroupInvite, PublicProfile, QuestClaim,
  GroupActivity, ChallengeMeta, PendingOrder,
} from '@intizom/shared-types';
import { cacheGet, cacheSet } from '../lib/localCache';
import { logError } from '../lib/log';

function pad(n: number) { return n.toString().padStart(2, '0'); }
function dateKey(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function monthDocId(uid: string, dateStr: string) { return `${uid}_${dateStr.substring(0,7)}`; }

function docWithId<T extends { id?: string }>(snap: { id: string; data: () => unknown }): T & { id: string } {
  const data = snap.data() as T;
  return { ...data, id: data.id || snap.id };
}

/** Creates Firestore profile + inventory for new browser-auth users. */
export async function ensureUserProfile(uid: string, authUser: FirebaseAuthUser): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const existing = await getDoc(userRef);
  if (existing.exists()) return;

  const now = Math.floor(Date.now() / 1000);
  const name =
    authUser.displayName?.trim() ||
    authUser.email?.split('@')[0]?.trim() ||
    'User';

  const newUser: User = {
    uid,
    name,
    email: authUser.email ?? null,
    language: 'uz',
    prayerSchool: 'hanafi',
    city: 'tashkent',
    restDays: [],
    timezone: 'Asia/Tashkent',
    weekStart: 'monday',
    stats: { totalCompleted: 0, currentStreak: 0, bestStreak: 0 },
    createdAt: { seconds: now, nanoseconds: 0 },
    onboardingCompleted: true,
    economy: { niyatPoints: 0, seasonNP: 0, baraka: 0, totalBaraka: 0 },
  };
  await setDoc(userRef, newUser);

  const invRef = doc(db, 'userInventory', uid);
  const invExisting = await getDoc(invRef);
  if (!invExisting.exists()) {
    await setDoc(invRef, {
      userId: uid,
      mercyTokens: 0,
      shieldTokens: 0,
      unlockedFeatures: [],
      lastTokenRefresh: { seconds: now, nanoseconds: 0 },
    });
  }
}

export function useUserProfile(uid: string) {
  const [profile, setProfile] = useState<User | null>(() => cacheGet<User>(uid, 'profile'));
  useEffect(() => {
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as User;
          setProfile(data);
          cacheSet(uid, 'profile', data);
        }
      },
      (err) => console.error('[useUserProfile]', err)
    );
  }, [uid]);
  return profile;
}

/**
 * Resets seasonNP at season boundaries (client-side; Spark plan has no Functions).
 * On the first load after a season changes, seasonNP resets to 0 and a small
 * end-of-season Baraka bonus (≤5, within rules caps) is awarded. The first time a
 * user is seen we only stamp the current season id — no reset, no bonus — so
 * existing accounts aren't wiped. Runs at most once per mount.
 */
export function useSeasonRollover(uid: string, profile: User | null): void {
  const ranRef = useRef(false);
  useEffect(() => {
    if (!profile || ranRef.current) return;
    const currentSeasonId = activeSeasonId(new Date(), false);
    const lastSeasonId = profile.economy?.seasonId ?? null;

    // First-time adoption: stamp the season without resetting accumulated NP.
    if (lastSeasonId === null) {
      if (currentSeasonId !== null) {
        ranRef.current = true;
        void updateDoc(doc(db, 'users', uid), { 'economy.seasonId': currentSeasonId })
          .catch((err) => logError('seasonRollover.adopt', err));
      }
      return;
    }

    const result = computeSeasonRollover({
      seasonNP: profile.economy?.seasonNP ?? 0,
      lastSeasonId,
      currentSeasonId,
    });
    if (!result.due) return;

    ranRef.current = true;
    void updateDoc(doc(db, 'users', uid), {
      'economy.seasonNP': result.newSeasonNP,
      'economy.seasonId': result.nextSeasonId,
      'economy.baraka': increment(result.barakaBonus),
      'economy.totalBaraka': increment(result.barakaBonus),
      'economy.lastEconomyUpdate': serverTimestamp(),
    }).catch((err) => logError('seasonRollover', err));
  }, [uid, profile?.economy?.seasonNP, profile?.economy?.seasonId]);
}

export function useTodayHabits(uid: string) {
  const [habits, setHabits] = useState<Habit[]>(() => cacheGet<Habit[]>(uid, 'habits') || []);
  useEffect(() => {
    const q = query(collection(db, 'habits'), where('userId', '==', uid), where('isActive', '==', true));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => docWithId<Habit>(d));
        setHabits(list);
        cacheSet(uid, 'habits', list);
      },
      (err) => console.error('[useTodayHabits]', err)
    );
  }, [uid]);
  return habits;
}

export function useTodayCompletions(uid: string, dateStr: string) {
  const cacheKey = `completions_${dateStr}`;
  const [completions, setCompletions] = useState<HabitCompletion[]>(
    () => cacheGet<HabitCompletion[]>(uid, cacheKey) || []
  );
  useEffect(() => {
    const docId = monthDocId(uid, dateStr);
    return onSnapshot(
      doc(db, 'monthlyCompletions', docId),
      (snap) => {
        if (!snap.exists()) {
          setCompletions([]);
          cacheSet(uid, cacheKey, []);
          return;
        }
        const dayData = snap.data()?.days?.[dateStr] || {};
        const list = Object.values(dayData) as HabitCompletion[];
        setCompletions(list);
        cacheSet(uid, cacheKey, list);
      },
      (err) => console.error('[useTodayCompletions]', err)
    );
  }, [uid, dateStr, cacheKey]);
  return completions;
}

export async function setCompletionStatus(
  user: User,
  habit: Habit,
  dateStr: string,
  status: 'completed' | 'skipped' | 'missed' | 'forgiven' | null
): Promise<void> {
  const uid = user.uid;
  const habitId = habit.id;
  const docId = monthDocId(uid, dateStr);
  const docRef = doc(db, 'monthlyCompletions', docId);

  if (status === null) {
    const existing = await getDoc(docRef);
    if (!existing.exists()) return;
    await updateDoc(docRef, { [`days.${dateStr}.${habitId}`]: deleteField() });
    return;
  }

  const now = new Date();
  const completion: HabitCompletion = {
    id: `${uid}_${habitId}_${dateStr}`,
    habitId,
    userId: uid,
    date: dateStr,
    status,
    source: 'app',
    timestamp: { seconds: Math.floor(now.getTime() / 1000), nanoseconds: 0 },
  };
  await setDoc(docRef, { userId: uid, days: { [dateStr]: { [habitId]: completion } } }, { merge: true });

  if (status === 'completed') {
    // Idempotency gate: one award per (uid, habit, day). The claim doc is
    // create-only at the rules layer, so re-toggling a completion can never
    // re-award NP/Baraka or re-increment totalCompleted. Mirrors claimQuest.
    const claimId = completionClaimId(uid, habitId, dateStr);
    const claimRef = doc(db, 'completionClaims', claimId);
    const claimSnap = await getDoc(claimRef);
    if (claimSnap.exists()) return; // already rewarded today

    // Web has no combo session; inputs mirror the bot so NP/Baraka match across surfaces.
    const isPrayerAnchored = !!habit.schedule?.prayerWindow;
    const reward = awardForCompletion({
      uid,
      habitId,
      targetDateStr: dateStr,
      userStats: {
        currentStreak: user.stats?.currentStreak || 0,
        bestStreak: user.stats?.bestStreak || 0,
        totalCompleted: user.stats?.totalCompleted || 0,
      },
      comboChain: 1,
      isRamadan: false,
      isPrayerAnchored,
      completedWithinPrayerWindow: isPrayerAnchored,
      habitCategory: habit.category || 'spiritual',
    });

    await setDoc(claimRef, {
      id: claimId,
      userId: uid,
      habitId,
      date: dateStr,
      niyatAwarded: reward.niyat,
      barakaAwarded: reward.baraka,
      claimedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', uid), {
      'economy.niyatPoints': increment(reward.niyat),
      'economy.seasonNP': increment(reward.niyat),
      'economy.baraka': increment(reward.baraka),
      'economy.totalBaraka': increment(reward.baraka > 0 ? reward.baraka : 0),
      'economy.lastEconomyUpdate': serverTimestamp(),
      'stats.totalCompleted': increment(1),
    });
  }
}

export function useConsistencyLogs(uid: string) {
  const [logs, setLogs] = useState<ConsistencyLog[]>([]);
  useEffect(() => {
    const q = query(collection(db, 'consistencyLogs'), where('userId', '==', uid));
    return onSnapshot(q, (snap) => setLogs(snap.docs.map((d) => d.data() as ConsistencyLog)));
  }, [uid]);
  return logs;
}

export function useInventory(uid: string) {
  const [inv, setInv] = useState<UserInventory | null>(null);
  useEffect(() => {
    return onSnapshot(doc(db, 'userInventory', uid), (snap) => {
      if (snap.exists()) setInv(snap.data() as UserInventory);
    });
  }, [uid]);
  return inv;
}

export function useEvents(uid: string) {
  const [events, setEvents] = useState<PlanEvent[]>([]);
  useEffect(() => {
    const q = query(collection(db, 'events'), where('userId', '==', uid));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => docWithId<PlanEvent>(d)).sort((a, b) => a.date.localeCompare(b.date));
      setEvents(list);
    });
  }, [uid]);
  return events;
}

export async function createEvent(
  uid: string,
  data: { title: string; description?: string; date: string; time?: string; isAllDay: boolean }
): Promise<void> {
  const ref = await addDoc(collection(db, 'events'), {
    userId: uid,
    title: data.title,
    description: data.description || '',
    date: data.date,
    time: data.isAllDay ? '' : data.time || '',
    isAllDay: data.isAllDay,
    createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
  });
  await updateDoc(ref, { id: ref.id });
}

export async function updateEvent(eventId: string, partial: Partial<PlanEvent>): Promise<void> {
  await updateDoc(doc(db, 'events', eventId), partial as Record<string, unknown>);
}

export async function deleteEvent(eventId: string): Promise<void> {
  await deleteDoc(doc(db, 'events', eventId));
}

export async function updateUserProfile(uid: string, partial: Partial<User>): Promise<void> {
  await updateDoc(doc(db, 'users', uid), partial as Record<string, unknown>);
}

export async function setSickMode(uid: string, days: number): Promise<void> {
  const until = new Date();
  until.setDate(until.getDate() + days);
  until.setHours(23, 59, 59, 0);
  await updateDoc(doc(db, 'users', uid), {
    sickModeUntil: { seconds: Math.floor(until.getTime() / 1000), nanoseconds: 0 },
  });
}

export async function setVacationMode(uid: string, startMs: number, endMs: number): Promise<void> {
  await updateDoc(doc(db, 'users', uid), {
    vacationMode: {
      start: { seconds: Math.floor(startMs / 1000), nanoseconds: 0 },
      end: { seconds: Math.floor(endMs / 1000), nanoseconds: 0 },
    },
  });
}

export async function clearSpecialModes(uid: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { sickModeUntil: null, vacationMode: null });
}

export function usePendingOrders(uid: string) {
  const [orders, setOrders] = useState<PendingOrder[]>([]);
  useEffect(() => {
    const q = query(collection(db, 'pendingOrders'), where('userId', '==', uid));
    return onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => d.data() as PendingOrder)
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setOrders(list);
    });
  }, [uid]);
  return orders;
}

// ─── Analytics ────────────────────────────────────────────────────────────────

/** The {uid}_{YYYY-MM} rollup doc ids for the trailing `months` window (incl. current). */
function recentMonthDocIds(uid: string, months: number): string[] {
  const ids: string[] = [];
  const d = new Date();
  d.setDate(1); // avoid month-length rollover when stepping back
  for (let i = 0; i < months; i++) {
    ids.push(`${uid}_${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
    d.setMonth(d.getMonth() - 1);
  }
  return ids;
}

/**
 * Streams completion records for a user across the trailing `months` monthly
 * rollup docs (default 12). Reads are bounded by document id rather than an
 * unbounded `userId ==` scan, so cost stays flat as account history grows.
 * Firestore caps an `in` query at 30 ids, so `months` must be ≤ 30.
 */
export function useAllCompletions(uid: string, months = 12): HabitCompletion[] {
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const monthIds = useMemo(() => recentMonthDocIds(uid, Math.min(months, 30)), [uid, months]);
  const idsKey = monthIds.join(',');
  useEffect(() => {
    if (monthIds.length === 0) { setCompletions([]); return; }
    const q = query(collection(db, 'monthlyCompletions'), where(documentId(), 'in', monthIds));
    return onSnapshot(q, (snap) => {
      const flat: HabitCompletion[] = [];
      snap.docs.forEach((d) => {
        const days = (d.data().days as Record<string, Record<string, unknown>>) || {};
        Object.values(days).forEach((dayObj) =>
          Object.values(dayObj).forEach((c) => flat.push(c as HabitCompletion))
        );
      });
      setCompletions(flat);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);
  return completions;
}

// ─── Social ───────────────────────────────────────────────────────────────────

export function useGroups(uid: string): Group[] {
  const [groups, setGroups] = useState<Group[]>(() => cacheGet<Group[]>(uid, 'groups') || []);
  useEffect(() => {
    const q = query(collection(db, 'groups'), where('members', 'array-contains', uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => docWithId<Group>(d));
        setGroups(list);
        cacheSet(uid, 'groups', list);
      },
      (err) => console.error('[useGroups]', err)
    );
  }, [uid]);
  return groups;
}

/** Backfill groupInvites/{code} for groups created before the index existed. */
export async function ensureGroupInviteIndex(group: Group, uid: string): Promise<void> {
  if (!group.inviteCode || group.ownerId !== uid || !group.id) return;
  const inviteRef = doc(db, 'groupInvites', group.inviteCode);
  const existing = await getDoc(inviteRef);
  if (existing.exists()) return;
  const payload: GroupInvite = { groupId: group.id, createdBy: uid };
  await setDoc(inviteRef, payload);
}

export async function createGroup(uid: string, name: string, type: GroupType): Promise<string> {
  const code = generateInviteCode();
  const ref = await addDoc(collection(db, 'groups'), {
    name: name.trim(), type, ownerId: uid, members: [uid], inviteCode: code,
    description: '', createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
  });
  await updateDoc(ref, { id: ref.id });
  const invite: GroupInvite = { groupId: ref.id, createdBy: uid };
  await setDoc(doc(db, 'groupInvites', code), invite);
  return ref.id;
}

export async function joinGroupByCode(uid: string, code: string): Promise<void> {
  const upper = code.toUpperCase().trim();
  if (upper.length < 4) throw new Error('INVALID_CODE');

  // Firestore rules: non-members cannot list/query groups — resolve via groupInvites/{code}.
  const inviteSnap = await getDoc(doc(db, 'groupInvites', upper));
  if (!inviteSnap.exists()) throw new Error('INVALID_CODE');

  const { groupId } = inviteSnap.data() as GroupInvite;
  const groupRef = doc(db, 'groups', groupId);
  const groupSnap = await getDoc(groupRef);
  if (!groupSnap.exists()) throw new Error('INVALID_CODE');

  const group = docWithId<Group>(groupSnap);
  if (group.members.includes(uid)) return;
  if (group.type === 'family' && group.members.length >= 5) throw new Error('FAMILY_FULL');
  await updateDoc(groupRef, { members: arrayUnion(uid) });
}

export async function leaveGroup(uid: string, groupId: string, isOwner: boolean): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  const groupSnap = await getDoc(groupRef);
  const inviteCode = groupSnap.exists() ? (groupSnap.data() as Group).inviteCode : null;

  if (isOwner) {
    if (inviteCode) await deleteDoc(doc(db, 'groupInvites', inviteCode));
    await deleteDoc(groupRef);
  } else {
    await updateDoc(groupRef, { members: arrayRemove(uid) });
  }
}

export async function writePendingOrder(
  uid: string,
  orderId: string,
  productId: string,
  title: string,
  priceUZS: number,
  telegramUsername?: string
): Promise<void> {
  await setDoc(doc(db, 'pendingOrders', orderId), {
    orderId, userId: uid, productId, title, priceUZS,
    status: 'pending',
    telegramUsername: telegramUsername || null,
    createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
    fulfilledAt: null, fulfilledBy: null,
  });
}

// ─── Public profiles (leaderboard display) ───────────────────────────────────

/** Mirror the user's display name + rank into a public doc others can read. */
export async function syncPublicProfile(
  uid: string,
  name: string,
  rankId: string,
  rankEmoji: string,
  seasonNP: number
): Promise<void> {
  await setDoc(
    doc(db, 'publicProfiles', uid),
    {
      uid,
      name: (name || '—').slice(0, 60),
      rankId,
      rankEmoji,
      seasonNP,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Streams the public profiles for a set of uids (chunked by Firestore's `in` cap of 30). */
export function usePublicProfiles(uids: string[]): Record<string, PublicProfile> {
  const [profiles, setProfiles] = useState<Record<string, PublicProfile>>({});
  const key = uids.slice().sort().join(',');
  useEffect(() => {
    if (uids.length === 0) { setProfiles({}); return; }
    const chunks: string[][] = [];
    for (let i = 0; i < uids.length; i += 30) chunks.push(uids.slice(i, i + 30));
    const unsubs = chunks.map((chunk) => {
      const q = query(collection(db, 'publicProfiles'), where('uid', 'in', chunk));
      return onSnapshot(
        q,
        (snap) => {
          setProfiles((prev) => {
            const next = { ...prev };
            snap.docs.forEach((d) => { next[d.id] = d.data() as PublicProfile; });
            return next;
          });
        },
        (err) => logError('usePublicProfiles', err)
      );
    });
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return profiles;
}

// ─── Quests (deterministic daily + idempotent claim) ─────────────────────────

/** Streams the set of quest ids the user has already claimed today. */
export function useClaimedQuests(uid: string, dateStr: string): Set<string> {
  const [claimed, setClaimed] = useState<Set<string>>(new Set());
  useEffect(() => {
    const q = query(
      collection(db, 'questClaims'),
      where('userId', '==', uid),
      where('date', '==', dateStr)
    );
    return onSnapshot(
      q,
      (snap) => setClaimed(new Set(snap.docs.map((d) => (d.data() as QuestClaim).questId))),
      (err) => logError('useClaimedQuests', err)
    );
  }, [uid, dateStr]);
  return claimed;
}

/**
 * Claim a completed quest. Idempotent: the claim doc id is `${uid}_${date}_${questId}`,
 * and `create` rules reject overwrites, so a double-tap can never double-pay.
 */
export async function claimQuest(
  uid: string,
  dateStr: string,
  questId: string,
  niyatReward: number,
  barakaReward: number
): Promise<boolean> {
  const claimId = questClaimId(uid, dateStr, questId);
  const ref = doc(db, 'questClaims', claimId);
  const existing = await getDoc(ref);
  if (existing.exists()) return false; // already claimed

  await setDoc(ref, {
    id: claimId,
    userId: uid,
    date: dateStr,
    questId,
    niyatAwarded: niyatReward,
    barakaAwarded: barakaReward,
    claimedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'users', uid), {
    'economy.niyatPoints': increment(niyatReward),
    'economy.seasonNP': increment(niyatReward),
    'economy.baraka': increment(barakaReward),
    'economy.totalBaraka': increment(barakaReward > 0 ? barakaReward : 0),
    'economy.lastEconomyUpdate': serverTimestamp(),
  });
  return true;
}

// ─── Group activity / leaderboards ───────────────────────────────────────────

/**
 * Upsert the current user's weekly activity row for a group. One doc per
 * group+user+week. Rules enforce userId == auth.uid.
 */
export async function upsertGroupActivity(
  groupId: string,
  uid: string,
  weekStartDate: string,
  completedCount: number,
  expectedCount: number,
  score: number
): Promise<void> {
  const activityId = `${groupId}_${uid}_${weekStartDate}`;
  await setDoc(
    doc(db, 'groups', groupId, 'groupActivity', activityId),
    {
      id: activityId,
      groupId,
      userId: uid,
      weekStartDate,
      completedCount,
      expectedCount,
      score,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/** Streams all members' activity rows for a group + week. */
export function useGroupActivity(groupId: string | null, weekStartDate: string): GroupActivity[] {
  const [rows, setRows] = useState<GroupActivity[]>([]);
  useEffect(() => {
    if (!groupId) { setRows([]); return; }
    const q = query(
      collection(db, 'groups', groupId, 'groupActivity'),
      where('weekStartDate', '==', weekStartDate)
    );
    return onSnapshot(
      q,
      (snap) => setRows(snap.docs.map((d) => d.data() as GroupActivity)),
      (err) => logError('useGroupActivity', err)
    );
  }, [groupId, weekStartDate]);
  return rows;
}

// ─── Challenges (on the Group doc's challengeMeta) ───────────────────────────

/** Start a challenge on a group (owner only, enforced by rules + ownerId check). */
export async function startChallenge(
  groupId: string,
  challengeType: ChallengeMeta['challengeType'],
  durationDays: number,
  habitId: string | null,
  memberIds: string[]
): Promise<void> {
  const now = Date.now();
  const end = now + durationDays * 24 * 60 * 60 * 1000;
  const progress: Record<string, number> = {};
  memberIds.forEach((m) => { progress[m] = 0; });
  const challengeMeta: ChallengeMeta = {
    challengeType,
    habitId: habitId || null,
    startDate: { seconds: Math.floor(now / 1000), nanoseconds: 0 },
    endDate: { seconds: Math.floor(end / 1000), nanoseconds: 0 },
    status: 'active',
    progress,
  };
  await updateDoc(doc(db, 'groups', groupId), { challengeMeta });
}

/** Update only the current user's slot in a challenge's progress map. */
export async function updateMyChallengeProgress(
  groupId: string,
  uid: string,
  value: number
): Promise<void> {
  await updateDoc(doc(db, 'groups', groupId), {
    [`challengeMeta.progress.${uid}`]: value,
  });
}

/**
 * Derive and push the current user's progress into every group whose challenge is
 * active, writing only their own self-slot (and only when the value changed, to
 * avoid redundant writes). Called after a completion is recorded.
 */
export async function syncChallengeProgress(params: {
  uid: string;
  groups: Group[];
  completions: HabitCompletion[];
  perfectDayStreak: number;
  windowDates: string[];
}): Promise<void> {
  await Promise.all(
    params.groups.map(async (g) => {
      const meta = g.challengeMeta;
      if (!meta || meta.status !== 'active') return;
      const value = deriveChallengeProgress({
        challengeType: meta.challengeType,
        habitId: meta.habitId ?? null,
        completions: params.completions.map((c) => ({
          habitId: c.habitId,
          date: c.date,
          status: c.status,
        })),
        windowDates: params.windowDates,
        perfectDayStreak: params.perfectDayStreak,
      });
      const current = meta.progress?.[params.uid] ?? 0;
      if (value !== current) {
        await updateMyChallengeProgress(g.id, params.uid, value);
      }
    })
  );
}

// ─── Social progress sync (call after stats recompute) ───────────────────────
//
// Pushes the user's public profile (name + rank) and their weekly activity row
// into every group they belong to. Safe to call on app load / after completion;
// all writes are owner-scoped and bounded by rules.

export async function syncSocialProgress(params: {
  uid: string;
  name: string;
  seasonNP: number;
  groups: Group[];
  weekCompleted: number;
  weekExpected: number;
}): Promise<void> {
  const rank = getRankFromNP(params.seasonNP);
  await syncPublicProfile(params.uid, params.name, rank.id, rank.emoji, params.seasonNP);

  const weekStart = weekStartKey(new Date());
  const score = computeWeekScore(params.weekCompleted, params.weekExpected);
  await Promise.all(
    params.groups.map((g) =>
      upsertGroupActivity(g.id, params.uid, weekStart, params.weekCompleted, params.weekExpected, score)
    )
  );
}
