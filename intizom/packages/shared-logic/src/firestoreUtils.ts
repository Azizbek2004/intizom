/**
 * Strips `undefined` values (recursively) before writing to Firestore, which rejects them.
 * Preserves Date objects and Firestore Timestamp-like objects ({ seconds, nanoseconds })
 * including the epoch (seconds === 0). Does NOT convert undefined to null.
 */
/**
 * Stable composite id for an idempotent habit-completion award claim.
 * One award per (user, habit, day), shared by web + bot so neither double-pays.
 */
export function completionClaimId(uid: string, habitId: string, dateStr: string): string {
  return `${uid}_${habitId}_${dateStr}`;
}

export function sanitizeForFirestore<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object' || obj instanceof Date) {
    return obj;
  }

  // Firestore Timestamp instance (has toDate) or serialized timestamp ({seconds, nanoseconds})
  const anyObj = obj as any;
  if (typeof anyObj.toDate === 'function') return obj;
  if (typeof anyObj.seconds === 'number' && typeof anyObj.nanoseconds === 'number') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj
      .filter((v) => v !== undefined)
      .map((v) => sanitizeForFirestore(v)) as unknown as T;
  }

  const clean: Record<string, unknown> = {};
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    const value = (obj as Record<string, unknown>)[key];
    if (value !== undefined) {
      clean[key] = sanitizeForFirestore(value);
    }
  }
  return clean as T;
}
