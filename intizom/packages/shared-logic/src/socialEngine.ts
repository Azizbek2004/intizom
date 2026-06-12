/** 6-char invite code — shared by web, mobile, and bot. */
export function generateInviteCode(): string {
  const codeBytes = new Uint8Array(4);
  crypto.getRandomValues(codeBytes);
  return Array.from(codeBytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .substring(0, 6)
    .toUpperCase();
}

export type SocialJoinError = 'INVALID_CODE' | 'FAMILY_FULL' | 'PERMISSION_DENIED';

export function parseSocialJoinError(err: unknown): SocialJoinError {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'FAMILY_FULL') return 'FAMILY_FULL';
  if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) return 'PERMISSION_DENIED';
  return 'INVALID_CODE';
}
