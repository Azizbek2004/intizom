# Blaze + Cloud Functions Migration Plan

**Status:** planning. The app currently runs on the Firebase **Spark** plan with a
client-authoritative economy. Everything below is the path to a
**server-authoritative** model — the only true fix for economy/stats integrity.

## Why this is needed

On Spark there are no Cloud Functions, so clients (web/mobile) write their own
`economy.*` and `stats.*`. Security rules can only **bound per-write deltas**
(`economyDeltasOk`, `statsSane`) and gate idempotency via create-only claim docs
(`questClaims`, `completionClaims`). That makes cheating *slow, bounded, and
detectable* — not impossible. A determined client can still:

- replay bounded writes to inflate `niyatPoints`/`baraka` over time;
- write a plausible-but-wrong `currentStreak`/`totalCompleted` within the caps;
- desync streak/season state across surfaces (web/mobile/bot each compute locally).

Server-authoritative writes close this: clients submit **intents** ("I completed
habit X on day D"); the server computes and writes the reward.

## Target architecture

```
client → callable/HTTPS Function (recordCompletion, claimQuest, startChallenge…)
              │  validates auth + input, computes reward via @intizom/shared-logic
              ▼
        Firestore (economy/stats/claims) — clients lose direct write on these fields
```

The pure logic already lives in `packages/shared-logic` (economyEngine, streakEngine,
challengeEngine, seasonRollover) and is unit-tested — Functions **import the same
modules**, so behaviour stays identical to today with zero logic duplication.

## Functions to add (`apps/functions`, Node 20, v2)

| Function | Type | Replaces today's client write |
|---|---|---|
| `recordCompletion` | callable | `setCompletionStatus` award block (web + bot) |
| `claimQuest` | callable | `claimQuest` economy write |
| `seasonRollover` | scheduled (daily) | `useSeasonRollover` client hook |
| `recomputeStreak` | callable / triggered | client streak math |
| `onCompletionWrite` | Firestore trigger | leaderboard/`groupActivity` + challenge progress sync |
| (keep) order fulfilment | already Admin-SDK in bot | — |

## Rules changes after migration

- `users`: make `economy.*` and `stats.*` **read-only to clients** (writable only by
  Admin SDK / Functions). Drop `economyDeltasOk`/`statsSane` once no client writes them.
- `completionClaims` / `questClaims`: become **Function-written**; clients keep read.
- `groups.challengeMeta.progress`: move the self-slot write into `onCompletionWrite`.
- Keep client writes only for genuine user content: `habits`, `events`,
  `monthlyCompletions` (the raw completion log — the *intent*), profile prefs.

## Rollout (incremental, low-risk)

1. **Enable Blaze** (set a budget alert; usage stays ~free at current scale).
2. Scaffold `apps/functions`; wire `@intizom/shared-logic` as a workspace dep.
3. Ship `recordCompletion` + `claimQuest`; have clients **call the Function** while
   still writing locally (dual-write, compare in logs) for one release.
4. Flip clients to Function-only; **tighten rules** to make economy/stats read-only.
5. Move season rollover to the scheduled Function; remove the client hook.
6. Backfill / audit: reconcile any drifted balances from `economyLogs`.

## Cost note

At ~10k DAU the completion/quest volume is well within Blaze's free tier; the
practical cost is the scheduled rollover + triggers, cents/month. The migration is
about **integrity**, not scale — but it also unlocks server-side anti-abuse
(rate limits, anomaly detection on `economyLogs`).

## Effort estimate

~2–3 focused days: scaffold + 2 callables + rules tightening + dual-write release.
The rest (triggers, scheduled rollover) can follow incrementally without blocking.
