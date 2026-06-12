import { useState, useEffect } from 'react';
import {
  doc, collection, query, where, onSnapshot, getDoc,
  setDoc, updateDoc, deleteDoc, addDoc, deleteField, increment, serverTimestamp,
  arrayUnion, arrayRemove,
} from 'firebase/firestore';
import type { User as FirebaseAuthUser } from 'firebase/auth';
import { db } from '../lib/firebase';
import { awardForCompletion, generateInviteCode } from '@intizom/shared-logic';
import {
  Habit, HabitCompletion, User, ConsistencyLog, UserInventory,
  PlanEvent, Group, GroupType, GroupInvite,
} from '@intizom/shared-types';
import { cacheGet, cacheSet } from '../lib/localCache';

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
  const [inv, setInv] = useState<(UserInventory & { unlockedFeatures: string[] }) | null>(null);
  useEffect(() => {
    return onSnapshot(doc(db, 'userInventory', uid), (snap) => {
      if (snap.exists()) setInv(snap.data() as any);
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
  await updateDoc(doc(db, 'events', eventId), partial as any);
}

export async function deleteEvent(eventId: string): Promise<void> {
  await deleteDoc(doc(db, 'events', eventId));
}

export async function updateUserProfile(uid: string, partial: Partial<User>): Promise<void> {
  await updateDoc(doc(db, 'users', uid), partial as any);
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
  const [orders, setOrders] = useState<any[]>([]);
  useEffect(() => {
    const q = query(collection(db, 'pendingOrders'), where('userId', '==', uid));
    return onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => d.data())
        .sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setOrders(list);
    });
  }, [uid]);
  return orders;
}

// ─── Analytics ────────────────────────────────────────────────────────────────

/** Streams all completion records for a user across all monthly rollup docs. */
export function useAllCompletions(uid: string): HabitCompletion[] {
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  useEffect(() => {
    const q = query(collection(db, 'monthlyCompletions'), where('userId', '==', uid));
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
  }, [uid]);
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
