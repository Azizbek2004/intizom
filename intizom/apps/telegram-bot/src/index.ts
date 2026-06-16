import { Telegraf, Markup } from 'telegraf';
import express from 'express';
import cors from 'cors';
import * as admin from 'firebase-admin';
import dotenv from 'dotenv';
import { firebaseService } from './services/firebaseService';
import { getBotTranslation, BotLanguage } from './templates/translations';
import { validateInitData } from './utils/validateInitData';
import { scheduleDailyDigest } from './jobs/digest';

dotenv.config();

// ─── Config ──────────────────────────────────────────────────────────────────

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const WEBAPP_URL = process.env.WEBAPP_URL || '';
const ALLOWED_WEBAPP_ORIGIN = process.env.ALLOWED_WEBAPP_ORIGIN || WEBAPP_URL;
const PORT = parseInt(process.env.PORT || '8080', 10);

const ADMIN_IDS = new Set(
  (process.env.ADMIN_TELEGRAM_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
);

function isAdmin(telegramId: string | number): boolean {
  return ADMIN_IDS.has(String(telegramId));
}

function getTodayStr(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ─── Bot init ────────────────────────────────────────────────────────────────

if (!BOT_TOKEN) {
  console.warn('[Bot] TELEGRAM_BOT_TOKEN not set — bot commands disabled.');
}

const bot = BOT_TOKEN ? new Telegraf(BOT_TOKEN) : null;

// ─── Bot commands ─────────────────────────────────────────────────────────────

if (bot) {
  // /start
  bot.start(async (ctx) => {
    const user = await firebaseService.getUserByTelegramId(ctx.from.id.toString());
    const lang = (user?.language || 'uz') as BotLanguage;
    const t = getBotTranslation(lang);

    if (WEBAPP_URL) {
      await ctx.reply(t.welcome, {
        reply_markup: Markup.inlineKeyboard([
          [Markup.button.webApp('📱 Open Intizom App', WEBAPP_URL)],
        ]).reply_markup,
      });
    } else {
      await ctx.reply(t.welcome);
    }
  });

  // /help
  bot.command('help', async (ctx) => {
    const user = await firebaseService.getUserByTelegramId(ctx.from.id.toString());
    const lang = (user?.language || 'uz') as BotLanguage;
    await ctx.reply(getBotTranslation(lang).help);
  });

  // /app — launch the Mini App
  bot.command('app', async (ctx) => {
    if (!WEBAPP_URL) {
      await ctx.reply('Web app not configured.');
      return;
    }
    await ctx.reply('Open the Intizom Mini App:', {
      reply_markup: Markup.inlineKeyboard([
        [Markup.button.webApp('📱 Open Intizom', WEBAPP_URL)],
      ]).reply_markup,
    });
  });

  // /link <code>
  bot.command('link', async (ctx) => {
    const parts = ctx.message.text.trim().split(/\s+/);
    // Language defaults to 'uz' here intentionally: the account is not yet
    // linked so we cannot look up the user's preference. After linking,
    // all subsequent commands resolve the real language from Firestore.
    const t = getBotTranslation('uz');

    if (parts.length < 2) {
      await ctx.reply(t.invalidCommand);
      return;
    }

    const code = parts[1];
    const telegramId = ctx.from.id.toString();
    const result = await firebaseService.linkTelegramAccount(code, telegramId, ctx.from.username);

    if (result.success && result.user) {
      const lang = (result.user.language || 'uz') as BotLanguage;
      await ctx.reply(getBotTranslation(lang).linkSuccess.replace('{name}', result.user.name));
    } else {
      await ctx.reply(t.linkInvalid);
    }
  });

  // /today — show today's habits with inline buttons
  const sendTodayAgenda = async (ctx: any, telegramId: string, editMsgId?: number) => {
    const user = await firebaseService.getUserByTelegramId(telegramId);
    if (!user) {
      const msg = getBotTranslation('uz').notLinked;
      return editMsgId ? ctx.editMessageText(msg) : ctx.reply(msg);
    }

    const lang = (user.language || 'uz') as BotLanguage;
    const t = getBotTranslation(lang);
    const dateStr = getTodayStr();
    const habits = await firebaseService.getTodayHabits(user);

    if (habits.length === 0) {
      const msg = t.noHabits;
      return editMsgId ? ctx.editMessageText(msg) : ctx.reply(msg);
    }

    const completions = await firebaseService.getCompletions(user.uid, dateStr);
    const completionsMap = new Map(completions.map((c) => [c.habitId, c.status]));

    let text = t.todayTitle.replace('{date}', dateStr);
    const buttons: any[][] = [];

    habits.forEach((habit, idx) => {
      const status = completionsMap.get(habit.id);
      const statusLabels = {
        completed: t.statusCompleted,
        skipped: t.statusSkipped,
        missed: t.statusMissed,
        forgiven: t.statusForgiven,
      } as const;
      const statusStr = status
        ? statusLabels[status as keyof typeof statusLabels] ?? status
        : t.statusPending;

      text += t.habitRow
        .replace('{idx}', String(idx + 1))
        .replace('{title}', habit.title)
        .replace('{status}', statusStr);

      if (!status) {
        buttons.push([
          Markup.button.callback(`✅ ${habit.title}`, `done:${habit.id}:${dateStr}`),
          Markup.button.callback('⏭ Skip', `skip:${habit.id}:${dateStr}`),
        ]);
      }
    });

    const kb = Markup.inlineKeyboard(buttons);
    return editMsgId ? ctx.editMessageText(text, kb) : ctx.reply(text, kb);
  };

  bot.command('today', async (ctx) => {
    await sendTodayAgenda(ctx, ctx.from.id.toString());
  });

  // /done [habitId]
  bot.command('done', async (ctx) => {
    const telegramId = ctx.from.id.toString();
    const user = await firebaseService.getUserByTelegramId(telegramId);
    if (!user) {
      await ctx.reply(getBotTranslation('uz').notLinked);
      return;
    }

    const lang = (user.language || 'uz') as BotLanguage;
    const t = getBotTranslation(lang);
    const dateStr = getTodayStr();
    const parts = ctx.message.text.trim().split(/\s+/);

    if (parts.length < 2) {
      const habits = await firebaseService.getTodayHabits(user);
      const completions = await firebaseService.getCompletions(user.uid, dateStr);
      const completedIds = new Set(completions.map((c) => c.habitId));
      const pending = habits.filter((h) => !completedIds.has(h.id));

      if (pending.length === 0) {
        await ctx.reply(t.noHabits);
        return;
      }
      await ctx.reply('Select habit to complete:', {
        reply_markup: Markup.inlineKeyboard(
          pending.map((h) => [Markup.button.callback(`✅ ${h.title}`, `done:${h.id}:${dateStr}`)])
        ).reply_markup,
      });
      return;
    }

    const habitId = parts[1];
    try {
      await firebaseService.setCompletionStatus(user.uid, habitId, dateStr, 'completed');
      await ctx.reply(t.doneConfirm.replace('{title}', `Habit ${habitId}`));
    } catch {
      await ctx.reply('Failed to mark habit done.');
    }
  });

  // /score
  bot.command('score', async (ctx) => {
    const user = await firebaseService.getUserByTelegramId(ctx.from.id.toString());
    if (!user) {
      await ctx.reply(getBotTranslation('uz').notLinked);
      return;
    }
    const lang = (user.language || 'uz') as BotLanguage;
    const t = getBotTranslation(lang);
    const now = new Date();
    const [log, inv] = await Promise.all([
      firebaseService.getConsistencyLog(user.uid, now.getFullYear(), now.getMonth() + 1),
      firebaseService.getUserInventory(user.uid),
    ]);

    await ctx.reply(
      t.scoreTitle
        .replace('{score}', String(log ? Math.round(log.score) : 0))
        .replace('{currentStreak}', String(user.stats?.currentStreak || 0))
        .replace('{bestStreak}', String(user.stats?.bestStreak || 0))
        .replace('{mercyTokens}', String(inv?.mercyTokens ?? 0))
        .replace('{shieldTokens}', String(inv?.shieldTokens ?? 0))
    );
  });

  // ─── Admin commands ──────────────────────────────────────────────────────────

  // /orders — list pending orders (admin only)
  bot.command('orders', async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      await ctx.reply('⛔ Not authorized.');
      return;
    }
    const orders = await firebaseService.getPendingOrders();
    if (orders.length === 0) {
      await ctx.reply('✅ No pending orders.');
      return;
    }
    const lines = orders.map((o, i) =>
      `${i + 1}. <code>${o.orderId}</code>\n   ${o.title} — ${o.priceUZS.toLocaleString()} UZS\n   User: <code>${o.userId}</code>${o.telegramUsername ? ` (@${o.telegramUsername})` : ''}`
    );
    await ctx.reply(`📋 Pending orders:\n\n${lines.join('\n\n')}\n\nUse /grant <orderId> to fulfil.`, {
      parse_mode: 'HTML',
    });
  });

  // /grant <orderId>  OR  /grant <userId> <productId> [days]
  bot.command('grant', async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      await ctx.reply('⛔ Not authorized.');
      return;
    }
    const parts = ctx.message.text.trim().split(/\s+/);
    if (parts.length < 2) {
      await ctx.reply('Usage:\n/grant <orderId>\n/grant <userId> <productId> [subscriptionDays]');
      return;
    }

    // Two-arg form: /grant <userId> <productId> [days]
    if (parts.length >= 3) {
      const [, userId, productId, daysStr] = parts;
      const days = daysStr ? parseInt(daysStr, 10) : undefined;
      const ok = await firebaseService.manualGrant(userId, productId, days);
      await ctx.reply(ok ? `✅ Granted ${productId} to user ${userId}.` : `❌ Failed. Check product ID.`);
      return;
    }

    // One-arg form: /grant <orderId>
    const result = await firebaseService.fulfillOrder(parts[1], ctx.from.id.toString());
    if (result.success) {
      const o = result.order!;
      await ctx.reply(`✅ Order fulfilled!\n\nProduct: ${o.title}\nUser: <code>${o.userId}</code>`, {
        parse_mode: 'HTML',
      });
    } else {
      await ctx.reply(`❌ ${result.error}`);
    }
  });

  // ─── Callback queries (inline buttons) ───────────────────────────────────────

  bot.on('callback_query', async (ctx) => {
    const data = (ctx.callbackQuery as any).data as string;
    if (!data) return;

    const parts = data.split(':');
    if (parts.length < 3) return;

    const [action, habitId, dateStr] = parts;
    const telegramId = ctx.from.id.toString();
    const user = await firebaseService.getUserByTelegramId(telegramId);

    if (!user) {
      await ctx.answerCbQuery('Account not linked.');
      return;
    }

    const lang = (user.language || 'uz') as BotLanguage;
    const t = getBotTranslation(lang);

    try {
      if (action === 'done') {
        await firebaseService.setCompletionStatus(user.uid, habitId, dateStr, 'completed');
        await ctx.answerCbQuery(t.doneConfirm.replace('{title}', 'Habit'));
      } else if (action === 'skip') {
        await firebaseService.setCompletionStatus(user.uid, habitId, dateStr, 'skipped');
        await ctx.answerCbQuery(t.skipConfirm.replace('{title}', 'Habit'));
      }
      await sendTodayAgenda(ctx, telegramId, ctx.callbackQuery.message?.message_id);
    } catch (e) {
      console.error('Callback error:', e);
      await ctx.answerCbQuery('Failed to update.');
    }
  });

  // Set menu button to the Mini App on startup
  if (WEBAPP_URL) {
    bot.telegram
      .setChatMenuButton({ menuButton: { type: 'web_app', text: 'Open Intizom', web_app: { url: WEBAPP_URL } } })
      .then(() => console.log('[Bot] Menu button set to Mini App'))
      .catch((e) => console.warn('[Bot] Menu button not set:', e.message));
  }
}

// ─── Express server ──────────────────────────────────────────────────────────

const app = express();
app.use(express.json());

// CORS for the Mini App auth endpoint only. Locked to the configured origin(s);
// never falls back to allow-all. If none are configured we warn and deny
// cross-origin requests rather than opening the token endpoint to the world.
const ALLOWED_ORIGINS = new Set(
  ALLOWED_WEBAPP_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
);
if (ALLOWED_ORIGINS.size === 0) {
  console.warn('[CORS] ALLOWED_WEBAPP_ORIGIN/WEBAPP_URL not set — /auth/telegram will reject cross-origin requests.');
}
const webAppCors = cors({
  origin: (origin, cb) => {
    // Same-origin / server-to-server requests have no Origin header — allow those.
    if (!origin || ALLOWED_ORIGINS.has(origin)) return cb(null, true);
    cb(new Error('Origin not allowed'));
  },
  methods: ['POST', 'OPTIONS'],
});

// Lightweight in-memory fixed-window rate limiter (no extra dependency, so the
// fragile workspace install is untouched). Keyed by client IP. Single-instance
// only — revisit if the bot is scaled horizontally.
function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const now = Date.now();
    const key = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    const entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
    } else if (entry.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    } else {
      entry.count += 1;
    }
    // Opportunistic cleanup so the map can't grow unbounded.
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (now > v.resetAt) hits.delete(k);
    }
    next();
  };
}

// 20 auth attempts per IP per minute is far above legitimate use.
const authRateLimit = createRateLimiter(20, 60_000);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', botActive: !!bot });
});

// Telegram bot webhook
app.post('/webhook', async (req, res) => {
  if (!bot) {
    res.status(200).send('Bot not configured.');
    return;
  }
  try {
    await bot.handleUpdate(req.body, res);
  } catch (err) {
    console.error('[Webhook] Error:', err);
    res.status(500).send('Internal Error');
  }
});

/**
 * POST /auth/telegram
 * Body: { initData: string }
 * Used by the Mini App to obtain a Firebase custom token.
 * Returns: { customToken: string, profile: { uid, name, language } }
 *   or 401 for invalid initData
 *   or 409 { error: 'NOT_LINKED' } if user hasn't linked their account
 */
app.options('/auth/telegram', webAppCors, (_req, res) => res.sendStatus(204));
app.post('/auth/telegram', webAppCors, authRateLimit, async (req, res) => {
  const { initData } = req.body as { initData?: string };

  if (!initData) {
    res.status(400).json({ error: 'initData is required' });
    return;
  }

  if (!BOT_TOKEN) {
    res.status(500).json({ error: 'Bot not configured' });
    return;
  }

  const validation = validateInitData(initData, BOT_TOKEN);
  if (!validation.valid) {
    console.warn('[Auth] initData invalid:', validation.error);
    res.status(401).json({ error: validation.error || 'Invalid initData' });
    return;
  }

  const telegramUser = validation.user;
  if (!telegramUser?.id) {
    res.status(400).json({ error: 'No user in initData' });
    return;
  }

  const firestoreUser = await firebaseService.getUserByTelegramId(String(telegramUser.id));
  if (!firestoreUser) {
    res.status(409).json({ error: 'NOT_LINKED' });
    return;
  }

  try {
    const customToken = await admin.auth().createCustomToken(firestoreUser.uid);
    res.json({
      customToken,
      profile: {
        uid: firestoreUser.uid,
        name: firestoreUser.name,
        language: firestoreUser.language,
      },
    });
  } catch (err) {
    console.error('[Auth] createCustomToken failed:', err);
    res.status(500).json({ error: 'Token generation failed' });
  }
});

// ─── Start ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[Server] Listening on port ${PORT}`);
  if (bot) {
    if (process.env.WEBHOOK_URL) {
      bot.telegram
        .setWebhook(`${process.env.WEBHOOK_URL}/webhook`)
        .then(() => console.log('[Bot] Webhook set'))
        .catch((e) => console.error('[Bot] Webhook error:', e));
    } else {
      console.log('[Bot] No WEBHOOK_URL — polling mode (dev only)');
      bot.launch().catch((e) => console.error('[Bot] Launch error:', e));
    }
    scheduleDailyDigest(bot.telegram);
  }
});

process.once('SIGINT', () => bot?.stop('SIGINT'));
process.once('SIGTERM', () => bot?.stop('SIGTERM'));

export { bot };
