import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';

const PROJECT_ID = 'intizom-rules-test';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(resolve(__dirname, 'firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

/** Seed a doc bypassing rules. */
async function seed(path: string[], data: Record<string, unknown>): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), path.join('/')), data);
  });
}

describe('users / economy delta caps', () => {
  it('rejects granting more than 2000 NP in a single write', async () => {
    await seed(['users', 'alice'], {
      uid: 'alice',
      stats: { currentStreak: 0, bestStreak: 0, totalCompleted: 0 },
      economy: { niyatPoints: 0, seasonNP: 0, baraka: 0, totalBaraka: 0 },
    });
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      updateDoc(doc(alice, 'users/alice'), { 'economy.niyatPoints': 5000 })
    );
  });

  it('allows a bounded NP grant', async () => {
    await seed(['users', 'alice'], {
      uid: 'alice',
      stats: { currentStreak: 0, bestStreak: 0, totalCompleted: 0 },
      economy: { niyatPoints: 0, seasonNP: 0, baraka: 0, totalBaraka: 0 },
    });
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      updateDoc(doc(alice, 'users/alice'), { 'economy.niyatPoints': 100, 'economy.seasonNP': 100 })
    );
  });
});

describe('publicProfiles name length cap', () => {
  it('rejects a name longer than 60 chars', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      setDoc(doc(alice, 'publicProfiles/alice'), { uid: 'alice', name: 'x'.repeat(61) })
    );
  });
  it('allows a short name', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(
      setDoc(doc(alice, 'publicProfiles/alice'), { uid: 'alice', name: 'Ali' })
    );
  });
});

describe('groupActivity membership', () => {
  it('rejects a non-member writing a group activity row', async () => {
    await seed(['groups', 'g1'], {
      id: 'g1', ownerId: 'alice', members: ['alice'], type: 'public', inviteCode: 'ABC123',
    });
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(
      setDoc(doc(bob, 'groups/g1/groupActivity/g1_bob_2026-06-15'), {
        id: 'g1_bob_2026-06-15', groupId: 'g1', userId: 'bob',
        weekStartDate: '2026-06-15', completedCount: 1, expectedCount: 1, score: 100,
      })
    );
  });

  it('allows a member to write their own activity row', async () => {
    await seed(['groups', 'g1'], {
      id: 'g1', ownerId: 'alice', members: ['alice', 'bob'], type: 'public', inviteCode: 'ABC123',
    });
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertSucceeds(
      setDoc(doc(bob, 'groups/g1/groupActivity/g1_bob_2026-06-15'), {
        id: 'g1_bob_2026-06-15', groupId: 'g1', userId: 'bob',
        weekStartDate: '2026-06-15', completedCount: 1, expectedCount: 1, score: 100,
      })
    );
  });
});

describe('challengeMeta self-slot writes', () => {
  const challengeMeta = {
    challengeType: 'habit-duel',
    habitId: null,
    startDate: { seconds: 1000, nanoseconds: 0 },
    endDate: { seconds: 9_999_999, nanoseconds: 0 },
    status: 'active',
    progress: { alice: 0, bob: 0 },
  };

  it('lets a member update only their own progress slot', async () => {
    await seed(['groups', 'g1'], {
      id: 'g1', ownerId: 'alice', members: ['alice', 'bob'], type: 'public', inviteCode: 'ABC123', challengeMeta,
    });
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertSucceeds(
      updateDoc(doc(bob, 'groups/g1'), { 'challengeMeta.progress.bob': 2 })
    );
  });

  it('rejects a member writing someone else\'s progress slot', async () => {
    await seed(['groups', 'g1'], {
      id: 'g1', ownerId: 'alice', members: ['alice', 'bob'], type: 'public', inviteCode: 'ABC123', challengeMeta,
    });
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(
      updateDoc(doc(bob, 'groups/g1'), { 'challengeMeta.progress.alice': 99 })
    );
  });

  it('rejects a member changing the challenge status', async () => {
    await seed(['groups', 'g1'], {
      id: 'g1', ownerId: 'alice', members: ['alice', 'bob'], type: 'public', inviteCode: 'ABC123', challengeMeta,
    });
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(
      updateDoc(doc(bob, 'groups/g1'), { 'challengeMeta.progress.bob': 2, 'challengeMeta.status': 'completed' })
    );
  });
});

describe('questClaims idempotency', () => {
  const claim = {
    id: 'alice_2026-06-15_morning_warrior',
    userId: 'alice',
    date: '2026-06-15',
    questId: 'morning_warrior',
    niyatAwarded: 75,
    barakaAwarded: 1,
  };

  it('allows a first claim and rejects a duplicate create', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    const ref = doc(alice, 'questClaims/alice_2026-06-15_morning_warrior');
    await assertSucceeds(setDoc(ref, claim));

    // A second create of the same doc must be rejected (create-only rule).
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      // confirm it persisted
      const snap = await getDoc(doc(ctx.firestore(), 'questClaims/alice_2026-06-15_morning_warrior'));
      expect(snap.exists()).toBe(true);
    });
    await assertFails(updateDoc(ref, { niyatAwarded: 600 }));
  });

  it('rejects an over-cap reward', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      setDoc(doc(alice, 'questClaims/alice_2026-06-15_perfect_day_quest'), {
        ...claim, id: 'alice_2026-06-15_perfect_day_quest', questId: 'perfect_day_quest', niyatAwarded: 9999,
      })
    );
  });
});

describe('completionClaims idempotency', () => {
  const claim = {
    id: 'alice_habit1_2026-06-15',
    userId: 'alice',
    habitId: 'habit1',
    date: '2026-06-15',
    niyatAwarded: 30,
    barakaAwarded: 2,
  };

  it('allows a first claim and rejects any update (no re-award)', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    const ref = doc(alice, 'completionClaims/alice_habit1_2026-06-15');
    await assertSucceeds(setDoc(ref, claim));
    // Update path is closed, so re-toggling a completion can never re-pay.
    await assertFails(updateDoc(ref, { niyatAwarded: 60 }));
  });

  it("rejects a claim whose id doesn't start with the caller's uid", async () => {
    const bob = testEnv.authenticatedContext('bob').firestore();
    await assertFails(
      setDoc(doc(bob, 'completionClaims/alice_habit1_2026-06-15'), { ...claim, userId: 'bob' })
    );
  });

  it('rejects an over-cap niyat reward', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      setDoc(doc(alice, 'completionClaims/alice_habit2_2026-06-15'), {
        ...claim, id: 'alice_habit2_2026-06-15', habitId: 'habit2', niyatAwarded: 9999,
      })
    );
  });

  it('rejects an over-cap baraka reward', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      setDoc(doc(alice, 'completionClaims/alice_habit3_2026-06-15'), {
        ...claim, id: 'alice_habit3_2026-06-15', habitId: 'habit3', barakaAwarded: 50,
      })
    );
  });
});
