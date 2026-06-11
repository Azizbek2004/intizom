import { createHmac } from 'crypto';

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

  if (expectedHash !== hash) {
    return { valid: false, error: 'Hash mismatch — data tampered' };
  }

  // Freshness check
  const authDate = parseInt(params.get('auth_date') || '0', 10);
  const ageSeconds = Math.floor(Date.now() / 1000) - authDate;
  if (ageSeconds > MAX_AGE_SECONDS) {
    return { valid: false, error: `initData expired (${ageSeconds}s old)` };
  }

  // Parse user
  const userStr = params.get('user');
  const user: TelegramWebAppUser | undefined = userStr ? JSON.parse(userStr) : undefined;

  return { valid: true, user };
}
