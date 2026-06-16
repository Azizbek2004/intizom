import { completionClaimId } from './firestoreUtils';

describe('completionClaimId', () => {
  it('builds a stable {uid}_{habitId}_{date} id', () => {
    expect(completionClaimId('alice', 'habit1', '2026-06-15')).toBe('alice_habit1_2026-06-15');
  });

  it('is deterministic for the same habit-day (idempotency key)', () => {
    const a = completionClaimId('u', 'h', '2026-01-01');
    const b = completionClaimId('u', 'h', '2026-01-01');
    expect(a).toBe(b);
  });

  it('differs across habit and across day', () => {
    expect(completionClaimId('u', 'h1', '2026-01-01')).not.toBe(completionClaimId('u', 'h2', '2026-01-01'));
    expect(completionClaimId('u', 'h1', '2026-01-01')).not.toBe(completionClaimId('u', 'h1', '2026-01-02'));
  });

  it('keeps uid as the first underscore segment (rules read claimId.split("_")[0])', () => {
    expect(completionClaimId('alice', 'h', '2026-06-15').split('_')[0]).toBe('alice');
  });
});
