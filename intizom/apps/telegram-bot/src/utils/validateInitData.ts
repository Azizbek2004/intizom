import { createHmac, timingSafeEqual } from 'crypto';

export interface TelegramWebAppUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

interface ValidationResult {
  valid: boolean;
  user?: TelegramWebAppUser;
  error?: string;
}

const MAX_AGE_SECONDS = 3600; // 1 hour

/**
 * Validates Telegram WebApp initData using the HMAC-SHA256 algorithm
 * documented at https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function validateInitData(initData: string, botToken: string): ValidationResult {
  if (!initData) return { valid: false, error: 'initData is empty' };
  if (!botToken) return { valid: false, error: 'Bot token not configured' };

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return { valid: false, error: 'Invalid initData format' };
  }

  const hash = params.get('hash');
  if (!hash) return { valid: false, error: 'Missing hash' };
  params.delete('hash');

  // Build the data_check_string: sorted key=value pairs joined by \n
  const entries: string[] = [];
  params.forEach((value, key) => entries.push(`${key}=${value}`));
  entries.sort();
  const dataCheckString = entries.join('\n');

  // secret_key = HMAC-SHA256("WebAppData", bot_token)
  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();

  // expected_hash = hex(HMAC-SHA256(secret_key, data_check_string))
  const expectedHash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  // Constant-time comparison to avoid leaking the hash via response timing.
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  const actualBuf = Buffer.from(hash, 'hex');
  if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
    return { valid: false, error: 'Hash mismatch — data tampered' };
  }

  // Freshness check
  const authDate = parseInt(params.get('auth_date') || '0', 10);
  const ageSeconds = Math.floor(Date.now() / 1000) - authDate;
  if (ageSeconds > MAX_AGE_SECONDS) {
    return { valid: false, error: `initData expired (${ageSeconds}s old)` };
  }

  // Parse user — a malformed `user` field must not throw an unhandled 500.
  let user: TelegramWebAppUser | undefined;
  const userStr = params.get('user');
  if (userStr) {
    try {
      user = JSON.parse(userStr) as TelegramWebAppUser;
    } catch {
      return { valid: false, error: 'Invalid user payload' };
    }
  }

  return { valid: true, user };
}
