// BullMQ/Redis removed — free plan has no managed Redis.
// Simple paced sender: iterate users, wait 40ms between sends to stay under Telegram's 30 msg/s limit.

import { Telegram } from 'telegraf';
import { db } from '../config/firebase';
import { getBotTranslation, BotLanguage } from '../templates/translations';

function getTodayStr(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export async function buildDailyDigests(): Promise<{ telegramId: string; text: string }[]> {
  const dateStr = getTodayStr();
  const messages: { telegramId: string; text: string }[] = [];

  // Fetch all users with a linked Telegram account
  const usersSnap = await db.collection('users')
    .where('telegramId', '!=', null)
    .limit(500)
    .get();

  for (const userDoc of usersSnap.docs) {
    const user = userDoc.data() as any;
    if (!user.telegramId) continue;

    const lang = (user.language || 'uz') as BotLanguage;
    const t = getBotTranslation(lang);

    // Fetch today's completions from the monthly rollup
    const monthDocId = `${user.uid}_${dateStr.substring(0, 7)}`;
    const monthSnap = await db.collection('monthlyCompletions').doc(monthDocId).get();
    const dayData = monthSnap.exists ? (monthSnap.data()?.days?.[dateStr] || {}) : {};
    const completedToday = Object.values(dayData).filter((c: any) => c.status === 'completed').length;

    // Fetch active habit count
    const habitsSnap = await db.collection('habits')
      .where('userId', '==', user.uid)
      .where('isActive', '==', true)
      .get();
    const totalHabits = habitsSnap.size;

    if (totalHabits === 0) continue;

    const score = Math.round((completedToday / totalHabits) * 100);
    const streak = user.stats?.currentStreak || 0;

    const text = `📅 ${t.todayTitle.replace('{date}', dateStr)}\n` +
      `${t.scoreTitle
        .replace('{score}', String(score))
        .replace('{currentStreak}', String(streak))
        .replace('{bestStreak}', String(user.stats?.bestStreak || 0))
        .replace('{mercyTokens}', '—')
        .replace('{shieldTokens}', '—')}`;

    messages.push({ telegramId: user.telegramId, text });
  }

  return messages;
}

export async function sendPacedDigests(
  telegram: Telegram,
  messages: { telegramId: string; text: string }[]
): Promise<void> {
  for (const { telegramId, text } of messages) {
    try {
      await telegram.sendMessage(telegramId, text, { parse_mode: 'HTML' });
    } catch (err) {
      console.error(`[Digest] Failed to send to ${telegramId}:`, err);
    }
    // 40ms gap ≈ 25 msg/s, safely under Telegram's 30 msg/s limit
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

// Call this once after bot startup to schedule a 20:00 Tashkent (UTC+5 = 15:00 UTC) digest.
export function scheduleDailyDigest(telegram: Telegram): void {
  const DIGEST_HOUR_UTC = 15; // 20:00 Tashkent

  function msUntilNextDigest(): number {
    const now = new Date();
    const next = new Date(now);
    next.setUTCHours(DIGEST_HOUR_UTC, 0, 0, 0);
    if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
    return next.getTime() - now.getTime();
  }

  function scheduleNext() {
    setTimeout(async () => {
      try {
        const messages = await buildDailyDigests();
        await sendPacedDigests(telegram, messages);
        console.log(`[Digest] Sent to ${messages.length} users.`);
      } catch (err) {
        console.error('[Digest] Failed:', err);
      }
      scheduleNext(); // reschedule for next day
    }, msUntilNextDigest());
  }

  scheduleNext();
  console.log(`[Digest] Scheduled. Next digest in ${Math.round(msUntilNextDigest() / 60000)} min.`);
}
