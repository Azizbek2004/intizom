# INTIZOM — EXECUTABLE SPEC: Login-Crash Fix + Warm-Minimal Redesign

> **FOR AI AGENT.** This file is the single source of truth. It supersedes all older redesign docs (including the previous version of this file and `../intizom_design_revision_prompt.md`). Execute phases IN ORDER. Do not re-plan, do not re-investigate the bug (root cause already found and fixed), do not invent scope. The app has NO AI features, NO focus timers, NO Cloud Functions — never build screens for them.

---

## 0. AGENT OPERATING RULES (read first, obey always)

**Output style:**
- Be concise. No greetings, no closings, no filler, no restating the task.
- Report per phase: files changed (paths only), verification result, one-line status. Nothing else.
- Code over prose. Never explain self-evident code.

**Working rules:**
- Base path for all relative paths: `apps/mobile/` inside the `intizom/` monorepo (i18n package catalogs at `packages/i18n/src/locales/` from repo root).
- Mark each checklist item `[x]` in THIS file as you complete it. This file is your progress tracker.
- If a file's current content differs from what this spec assumes, READ the file and adapt — do not blindly paste. Spec written 2026-06-10.
- TypeScript strict. **No `any`.** Functional components only.
- Default to zero code comments; only comment non-obvious WHY (e.g. the theme-free ErrorBoundary).

**HARD CONSTRAINTS (violating any = failure):**
1. **NEVER run `npm install`, `npm uninstall`, `npx expo install`, or add/remove any dependency.** The Android build relies on manual symlinks in node_modules; any install wipes them and breaks the build.
2. Allowed libs (already installed): `react-native-reanimated` 3.10, `react-native-svg` 15.2, `expo-blur`, `expo-haptics`, `react-native-mmkv`, `@notifee/react-native`, `react-native-safe-area-context`, `@expo/vector-icons`.
3. **BANNED imports** (not installed, will crash the build): `react-native-gesture-handler`, `@gorhom/bottom-sheet`, `@shopify/flash-list`, `lottie-react-native`, `moti`. Bottom sheets = existing `src/components/ui/Sheet.tsx`. No swipe gestures anywhere.
4. Every user-facing string goes through `t('...')` (react-i18next). **Every new key must be added to ALL SIX catalog files** (see §2). UZ is the default language.
5. Spark Firebase plan: no Cloud Functions, no server-side code. Do not touch Firestore write logic in stores/services (economy writes are rule-bounded by design).
6. Ignore `apps/mobile/AGENTS.md` ("Expo v56 docs") — the app is **Expo SDK 51 / RN 0.74.5 / React 18.2 / expo-router 3.5**. Never upgrade anything.
7. **Hooks rule:** in every component, ALL hook calls must appear before the FIRST conditional `return`. This exact violation caused the production login crash. Check it on every screen you touch.
8. Hardcoded hex colors are forbidden in `src/app/**` and `src/components/**` except: `src/theme/colors.ts` and the ErrorBoundary fallback (`src/components/ui/ErrorBoundary.tsx`, intentionally theme-free).

**VERIFICATION (run at the end of EVERY phase; all must pass before moving on):**
```bash
# from apps/mobile
npx tsc --noEmit                                   # must be silent
grep -rn "react-native-paper" src                  # Phase 5: must be empty
grep -rn "#[0-9a-fA-F]\{3,8\}" --include="*.tsx" src/app src/components | grep -v "ui/ErrorBoundary.tsx"   # must be empty by end of Phase 5
# i18n parity (from repo root) — must print OK six times:
node -e '
const flat=(o,p="")=>Object.entries(o).flatMap(([k,v])=>typeof v==="object"?flat(v,p+k+"."):[p+k]);
const fs=require("fs");
for (const d of ["apps/mobile/src/translations","packages/i18n/src/locales"]) {
  const ref=flat(JSON.parse(fs.readFileSync(d+"/en.json"))).sort().join(",");
  for (const l of ["en","uz","ru"]) {
    const k=flat(JSON.parse(fs.readFileSync(d+"/"+l+".json"))).sort().join(",");
    console.log(d,l,k===ref?"OK":"KEY MISMATCH");
  }
}'
```
Note: the two catalog directories have DIFFERENT key sets from each other — parity is required per-directory across its 3 languages, not across directories. Do NOT run `scripts/extract-i18n.js` — it overwrites the package catalog.

---

## 1. CONTEXT

**App:** Intizom — Islamic habit/discipline tracker for Uzbekistan (UZ-Latin / RU / EN). Expo SDK 51, expo-router (file-based, `src/app/`), Zustand stores (`src/stores/`), `@react-native-firebase` (Auth/Firestore/Crashlytics), MMKV.

**Bug (FIXED in Phase 0 — already executed, see §3):** email login on Android release APK killed the app to the launcher. Cause: (a) `useAppTheme()` called after conditional early returns in `src/app/(app)/_layout.tsx` → hook-count change on login → React fatal "Rendered more hooks than during the previous render"; (b) root ErrorBoundary fallback used theme-dependent components while rendering OUTSIDE ThemeProvider → second throw inside the fallback → double fault → process death.

**Redesign direction (user-approved):** "Warm minimal" — cream canvas `#F7F5F0`, white oversized rounded cards (radius 24), emoji-led iconography, large titles, generous whitespace, springy reanimated motion, haptics everywhere; dark mode = warm charcoal `#1C1917` (NOT OLED black); accent = warm emerald `#199B69`. Feel: playful-calm, Headspace-adjacent. Scope: full UX restructure; backend/stores/Firestore schema untouched.

**Design system already exists — REUSE, never recreate:**
- Tokens: `src/theme/` (colors light+dark, HIG typography largeTitle→caption2, spacing xs(4)–xxxxl(48), radius, shadows, motion `springPresets` gentle/bouncy/snappy + `useReducedMotion()`), `useAppTheme()` from `src/theme/ThemeProvider.tsx`.
- Primitives in `src/components/ui/`: `Button` (primary/secondary/ghost/danger/destructiveGhost, sm/md/lg, built-in spring+haptic), `Card`, `ListRow`, `TextField`, `Toast`+`useToast` (**supports `action: { label, onPress }`**), `EmptyState` (**supports `emoji` prop**), `ConfirmSheet`, `Badge`, `StatCard`, `AnimatedNumber`, `AppText`, `Sheet` (bottom sheet: reanimated+Modal), `ProgressRing` (svg+reanimated), `Skeleton`, `CollapsibleHeader`, `LoadingScreen`, `ErrorBoundary`.
- Haptics: use the EXISTING `src/utils/haptics.ts` (`haptics.light/medium/heavy/success/warning/error/selection`). Do not create another wrapper.
- Stores: authStore, habitStore, economyStore (**Niyat Points + Baraka** — never "energy points"), inventoryStore (mercy/shield tokens), trackingStore, prayerStore, questStore, statsStore, comboStore, socialStore, settingsStore, purchaseStore.

---

## 2. i18n RULES

Two parallel catalog sets:
1. `apps/mobile/src/translations/{en,uz,ru}.json` (mobile app — the one screens use)
2. `packages/i18n/src/locales/{en,uz,ru}.json` (shared package)

- Every new key = edit **6 files** (add to both sets, all 3 languages). Write real UZ and RU translations (warm, respectful, community tone — never guilt-tripping). UZ uses Latin script.
- NEVER use the inline-fallback form `t('key', 'fallback text')` — it hides missing keys. Always real keys.
- Existing namespaces (mobile catalog): today, habits, stats, social, auth, onboarding, profile, more, common, gamification, quests, store, plan, analytics, errors, legal.

---

## 3. PHASE 0 — CRASH FIX ✅ ALREADY EXECUTED (verify only)

All items below are DONE in the working tree. Your only job: confirm intact, run §0 verification, move on.

- [x] `src/app/(app)/_layout.tsx`: `useAppTheme()` hoisted ABOVE the `isLoading`/`!firebaseUser`/`!user` guards.
- [x] `src/components/ui/ErrorBoundary.tsx`: fallback rewritten with plain RN `Text`/`Pressable`, hardcoded neutral styles, `safeT()` (i18n with English literal fallback). Intentionally theme-free.
- [x] `src/stores/authStore.ts`: `initAuthListener()` — single idempotent `onAuthStateChanged` listener (lazy-requires firebase/authService/i18n to avoid module cycles).
- [x] `src/app/_layout.tsx`: calls `initAuthListener()` in the mount effect, unsubscribes on unmount.
- [x] `src/hooks/useAuth.ts`: reduced to a pure authStore selector (same return shape — `{ user, firebaseUser, isLoading, isAuthenticated, error, clearError }`).
- [x] Codebase audited for other hook-after-early-return violations: none found.
- [ ] Run `npx tsc --noEmit` to confirm clean before starting Phase 1 work.

**Manual QA for the user (cannot be automated — include in final report):** build APK → email login lands on Today without crash; phone login; fresh signup → onboarding; existing session cold start.

---

## 4. PHASE 1 — WARM TOKEN RETUNE + PRIMITIVES (mostly executed; FINISH the rest)

### Already done — verify intact, do NOT redo:
- [x] `src/theme/colors.ts`: warm-minimal light+dark palettes (`bg #F7F5F0` / dark `#1C1917`, accent `#199B69`/`#34C08B`, warm grays, warm-shifted semantic + category colors) + exported `habitColorPalette` (user-selectable habit colors — data, not theme).
- [x] `src/theme/radius.ts`: controls 14 / cards 24 / sheets 28 / full 9999.
- [x] `src/theme/shadows.ts`: soft diffuse (card opacity 0.06 / floating 0.10, warm shadow color).
- [x] `src/components/ui/Button.tsx`: danger fg → `colors.onAccent`; borderRadius from `radius.controls`.
- [x] `src/components/ui/EmptyState.tsx`: optional `emoji` prop (icon optional, fallback `'leaf'`).
- [x] `src/components/ui/Toast.tsx`: optional `action: { label, onPress }` button; container `pointerEvents="box-none"`; theme shadow.
- [x] `src/components/ui/Skeleton.tsx`: `colors.ringTrack` instead of hex.
- [x] `src/app/(auth)/_layout.tsx` + `src/app/(app)/analytics/_layout.tsx`: tokenized (were dark-hardcoded).
- [x] `analytics.title` key added to all 6 catalogs.
- [x] `src/components/auth/OTPInput.tsx`: rebuilt on tokens (AppText, accent focus border).
- [x] `src/components/auth/LanguageToggle.tsx`: container bg → `colors.bgGrouped`.
- [x] `src/components/gamification/NPToast.tsx`: accent/accentSurface tokens.
- [x] `src/components/gamification/RankUpModal.tsx`: warm overlay, theme shadow.
- [x] `src/components/habits/ColorIconPicker.tsx`: palette imported from `theme/colors.ts`.
- [x] `src/components/settings/NotificationSettings.tsx`: rebuilt on tokens + AppText + real `t()` calls.

### REMAINING — do now:

- [ ] **4.1 Add `settings.notifications.*` keys to all 6 catalogs.** ⚠️ `NotificationSettings.tsx` ALREADY references them — they are currently MISSING and would render raw keys at runtime:
  - `settings.notifications.title` — EN "Notifications" / UZ "Bildirishnomalar" / RU "Уведомления"
  - `settings.notifications.prayer_reminders` — EN "Prayer reminders" / UZ "Namoz eslatmalari" / RU "Напоминания о намазе"
  - `settings.notifications.habit_reminders` — EN "Habit reminders" / UZ "Odat eslatmalari" / RU "Напоминания о привычках"
  - `settings.notifications.categories` — EN "Categories" / UZ "Toifalar" / RU "Категории"
  - `settings.notifications.quiet_hours` — EN "Quiet hours (non-spiritual muted)" / UZ "Sokin soatlar (ruhiy bo'lmaganlar o'chiriladi)" / RU "Тихие часы (нерелигиозные отключены)"
  - `settings.notifications.quiet_hours_range` — EN "Currently set from {{start}} to {{end}}" / UZ "Hozir {{start}} dan {{end}} gacha o'rnatilgan" / RU "Сейчас установлено с {{start}} до {{end}}"
- [ ] **4.2 Rebuild `src/components/settings/TelegramLink.tsx`** (still fully dark-hardcoded + English-hardcoded). Use `useAppTheme()` tokens, `AppText`, `Button` (primary, `loading` prop), card container (`bgElevated`, `radius.cards`). Keep ALL Firestore logic (`telegramLinks` doc write) and Clipboard logic exactly as-is. Replace `Alert.alert` with `useToast()`. Strings: reuse existing `profile.telegram_link_title`, `profile.telegram_link_desc`, `profile.telegram_code_expiry` ({{code}} param); ADD ×6: `profile.telegram_intro` (EN "Connect the Telegram bot to manage habits from chat." / UZ "Odatlarni chatdan boshqarish uchun Telegram botni ulang." / RU "Подключите Telegram-бота, чтобы управлять привычками из чата."), `profile.telegram_generate` (EN "Generate link code" / UZ "Ulanish kodini olish" / RU "Получить код привязки"), `profile.telegram_copied` (EN "Copied — send it to the bot" / UZ "Nusxalandi — botga yuboring" / RU "Скопировано — отправьте боту"), `profile.telegram_error` (EN "Could not generate a code. Try again." / UZ "Kod yaratilmadi. Qayta urinib ko'ring." / RU "Не удалось создать код. Попробуйте ещё раз.").
- [ ] **4.3** Run §0 verification. The hex audit will still flag Phase-3/4 screens (`habits/index.tsx`, `analytics/index.tsx`, invite screens, social subscreens) — those are fixed in their own phases; every file in the Phase-1 list above must be clean.

---

## 5. PHASE 2 — NEW STEP-BY-STEP ONBOARDING

Rebuild `src/app/(auth)/onboarding.tsx` (currently a 3-step inline switch: name → prayer school → rest days; READ it first — port its `completeOnboarding` payload and selection logic) into a 6-step flow. Create `src/components/onboarding/`:

- [ ] **5.1 `OnboardingShell.tsx`** — props `{ step: number; totalSteps: number; onBack?: () => void; children: React.ReactNode }`. Layout: `colors.bg` canvas; top row = back chevron (`Pressable` + MaterialCommunityIcons `chevron-left`, `accessibilityRole="button"`, hidden when `!onBack`) + progress dots (small circles; active dot stretches to a pill — animate width with `withSpring(springPresets.gentle)`, gate on `useReducedMotion()`); content = big centered white card (`bgElevated`, `radius.cards`, `shadows.card`, padding `spacing.xxl`). Step transition: `<Animated.View key={step} entering={SlideInRight.springify()} exiting={SlideOutLeft}>`; under reduced motion use `FadeIn`/`FadeOut`.
- [ ] **5.2 `StepLanguage.tsx`** — three large tappable cards: 🇺🇿 "O'zbekcha", 🇷🇺 "Русский", 🇬🇧 "English" (labels stay in their own language — no i18n keys needed for the three names). Tap → `i18n.changeLanguage(code)` immediately + `haptics.selection()` + auto-advance. Selected: accent border + `accentSurface` bg.
- [ ] **5.3 `StepName.tsx`** — `largeTitle` heading (`onboarding.nameLabel` exists), `TextField` (`onboarding.namePlaceholder` exists), Continue `Button` disabled until trimmed non-empty.
- [ ] **5.4 `StepFirstHabit.tsx`** — typed const `STARTER_HABITS: ReadonlyArray<{ id: string; emoji: string; titleKey: string; category: 'spiritual'|'health'|'learning'|'work'|'family' }>`: 🕌 prayers(spiritual), 📖 quran(spiritual), 🤲 adhkar(spiritual), 💧 water(health), 🚶 walk(health), 🛌 sleep(health). 2-column grid of emoji cards, single-select (spring scale on select + `haptics.selection()`), ghost skip button (`common.skip` exists). New keys ×6: `onboarding.firstHabitTitle` (EN "Pick your first habit" / UZ "Birinchi odatingizni tanlang" / RU "Выберите первую привычку"), `onboarding.firstHabitDesc` (EN "Start small. You can add more later." / UZ "Kichikdan boshlang. Keyinroq yana qo'shasiz." / RU "Начните с малого. Остальное добавите позже."), `onboarding.starter_prayers` (EN "5 daily prayers" / UZ "5 vaqt namoz" / RU "5 ежедневных намазов"), `onboarding.starter_quran` (EN "Read one Quran page" / UZ "Bir sahifa Qur'on o'qish" / RU "Читать страницу Корана"), `onboarding.starter_adhkar` (EN "Morning adhkar" / UZ "Ertalabki zikrlar" / RU "Утренние азкары"), `onboarding.starter_water` (EN "Drink water" / UZ "Suv ichish" / RU "Пить воду"), `onboarding.starter_walk` (EN "Daily walk" / UZ "Kunlik sayr" / RU "Ежедневная прогулка"), `onboarding.starter_sleep` (EN "Sleep early" / UZ "Erta uxlash" / RU "Ложиться раньше").
- [ ] **5.5 `StepPrayer.tsx`** — merges current steps 2+3: prayer-school cards hanafi/shafi (reuse `onboarding.schoolTitle/schoolDesc/schoolHanafi/schoolShafi/schoolHanafiSub/schoolShafiSub`, port logic) + rest-day multi-select chips (`onboarding.restTitle/restDesc`, port current chips).
- [ ] **5.6 `StepNotifications.tsx`** — big 🔔 emoji, `onboarding.notifTitle/notifDesc` (exist). Primary = new key ×6 `onboarding.notifAllow` (EN "Allow notifications" / UZ "Bildirishnomalarga ruxsat berish" / RU "Разрешить уведомления") → `notifee.requestPermission()` (covers Android 13 POST_NOTIFICATIONS) then advance REGARDLESS of result; ghost = `common.skip`. NEVER block progression.
- [ ] **5.7 `StepDone.tsx`** — celebration: large emoji (🌙) reanimated scale+fade burst, `haptics.success()`. New keys ×6: `onboarding.doneTitle` (EN "You're all set" / UZ "Hammasi tayyor" / RU "Всё готово"), `onboarding.doneDesc` (EN "Bismillah — let's build discipline, one day at a time." / UZ "Bismillah — intizomni kun sayin birga quramiz." / RU "Бисмиллях — будем строить дисциплину день за днём."). CTA = `onboarding.finish` (exists) → in order: (1) existing `completeOnboarding` from `src/hooks/useUser.ts` with `{ name, prayerSchool, restDays, language }`; (2) if a starter habit was picked, create it via habitStore's create action (READ `src/stores/habitStore.ts` for the signature; check the Habit type in `@intizom/shared-types` for icon/emoji/color fields and map sensibly); (3) `router.replace('/(app)/today')`. **`user.onboardingCompleted` must be true in the store BEFORE navigation** or `(app)/_layout` bounces back (redirect loop).
- [ ] **5.8 `onboarding.tsx`** orchestrator: `useState` for step + collected answers (language, name, starterHabitId, school, restDays) — state lives HERE so back-navigation preserves it. ALL hooks at top (§0.7).
- [ ] **5.9** §0 verification + report manual QA: full flow ×3 languages, back preserves state, skip paths, notification-deny path, starter habit appears on Today.

---

## 6. PHASE 3 — CORE LOOP (Today / Habits / Create-Edit)

- [ ] **6.1 `src/app/(app)/today.tsx`** (already token-based — redesign hierarchy): header = `today.greeting_name` (exists, `{{name}}` from authStore user) as `largeTitle` + date line (`title3`, `secondaryLabel`); hero = `ProgressRing` (today's completed/scheduled) with `AnimatedNumber` % inside + NP chip (`economyStore.niyatPoints`, `AnimatedNumber`, accent pill) — keep existing `NPToast`; prayer section = horizontal strip of compact prayer cards (restyle `src/components/prayer/PrayerTimesCard.tsx`/`PrayerTimeRow.tsx`; current window highlighted `prayerSurface` bg + `prayer` accent); habit list = oversized white cards (leading emoji/icon in colored circle from habit color, title, schedule subtitle), one-tap complete with `haptics.success()` + **undo: `useToast().show({ message: t('today.habit_completed'), variant: 'success', action: { label: t('today.undo'), onPress: <existing unmark/reset action> } })`** (keys exist); keep the existing long-press status sheet; empty = `<EmptyState emoji="🌙" title={t('today.no_habits_title')} body={t('today.no_habits_desc')} />`; loading = `Skeleton` rows matching final layout.
- [ ] **6.2 `src/app/(app)/habits/index.tsx`** — remove its hardcoded hex; emoji/icon-led cards grouped by category (category color dot + `habits.category.*`), `StreakFlame` per habit, `EmptyState` (`habits.empty_title/empty_desc`), floating primary Button → `/habits/new`.
- [ ] **6.3 Create shared `src/components/habits/HabitForm.tsx`** used by BOTH `habits/new.tsx` and `habits/[id]/edit.tsx` (READ both first). Fields: title `TextField` (`habits.title_label`, validate `habits.title_required`), description (`habits.desc_label`), `CategorySelector` (exists), `ColorIconPicker` (exists), schedule via existing `SchedulePicker` + `PrayerWindowPicker` opened inside `Sheet`; submit `habits.create_btn`/`habits.save_btn`; edit-only: pause `habits.deactivate_btn` + delete via `ConfirmSheet` (`habits.delete_title/delete_desc`). habitStore CRUD calls unchanged. All keys exist.
- [ ] **6.4** §0 verification + manual QA: create → today → complete (haptic+ring+undo toast) → undo → edit → delete; empty/loading visible; dark pass.

---

## 7. PHASE 4 — REMAINING SCREENS (batches; §0 verification after each)

- [ ] **7.1 Stats/Analytics:** `stats/index.tsx` (restyle), `analytics/index.tsx` (~20+ hex → tokens), `src/components/analytics/{CategoryPieChart,MonthlyBarChart,CompletionHeatmap}.tsx`, `src/components/stats/{MonthlyChart,ScoreCard,StreakFlame,MercyTokenButton}.tsx` (svg charts: axes/grid/labels from tokens, series from `catSpiritual…catFamily`). No-data: `EmptyState emoji="📊"`.
- [ ] **7.2 Social:** `social/index.tsx` + `family/[id]`, `family/create`, `groups/[id]`, `groups/join`, `challenges/[id]`, `challenges/create` + `src/components/social/{FamilyCard,GroupListItem,ChallengeProgress,MemberAvatar,InviteLinkButton}.tsx`. Member rows on `ListRow`; avatars = initial-letter circles in category colors; lists get `EmptyState` (reuse `social.hub.no_*`); forms on `TextField`+`Button`. Do NOT touch invite/join Firestore logic.
- [ ] **7.3 Economy/Gamification:** `store/index.tsx`, `quests.tsx`, `plan.tsx` restyle; `src/components/gamification/{QuestCard,BarakaBadge,ComboIndicator,SeasonBanner}.tsx`, `src/components/store/ProductCard.tsx`, `src/components/modals/{PurchaseSuccess,JoinGroupModal,SickModeModal,VacationModeModal}.tsx` → tokens + `Sheet`/`ConfirmSheet` where currently raw `Modal`s. **Keep every economy/purchase Firestore write byte-identical.**
- [ ] **7.4 Invite ×2:** `src/app/invite.tsx` (public deep-link) + `src/app/(app)/invite.tsx` (referral) — both dark-hardcoded. Retokenize; replace every `t('key','fallback')` with real keys: inventory the strings, add a new `invite.*` namespace ×6 with proper UZ/RU.
- [ ] **7.5 Auth screens:** `(auth)/email.tsx`, `verify.tsx`, `phone.tsx` — warm restyle (large title, generous spacing, card form area). FIX BUG in `email.tsx` (~line 116): password label is `t('auth.signIn') + ' / '` — wrong; add ×6 `auth.password` (EN "Password" / UZ "Parol" / RU "Пароль") and use it.
- [ ] **7.6 Welcome:** `src/app/index.tsx` — replace hardcoded Uzbek strings (~lines 29–51) with new `welcome.*` namespace ×6 (inventory + translate properly); warm hero (big emoji/wordmark, two Buttons).
- [ ] **7.7 Legal ×4:** `(legal)/{legal,terms,privacy,eula}.tsx` — restyle container/typography on tokens only; per-language legal text constants may stay hardcoded (legal-copy exemption).
- [ ] **7.8 More/Profile:** `more.tsx`, `profile.tsx` — grouped `ListRow` sections (Settings / Social / Legal / Account), chevrons, destructive rows in `danger` with `ConfirmSheet` (keys exist under `profile.*`).
- [ ] **7.9** Manual QA per batch: invite join, store purchase flow, quest complete, language switch ×3, sick/vacation toggles.

---

## 8. PHASE 5 — PAPER REMOVAL + FINAL SWEEP

- [ ] **8.1** `src/theme/ThemeProvider.tsx`: remove the `PaperProvider` bridge (`MD3LightTheme`/`MD3DarkTheme`/`paperTheme`) — render only `<ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>`. It is the LAST `react-native-paper` import in src — but only safe AFTER Phases 2–4 removed all Paper-dependent screens. Then `grep -rn "react-native-paper" src` must be empty. **Do NOT npm uninstall** (§0.1); you may delete the `package.json` dependency line WITHOUT running install.
- [ ] **8.2** Hex audit (§0) — empty.
- [ ] **8.3** a11y sweep: every `Pressable`/touchable has `accessibilityRole` + `accessibilityLabel` (or text child) + `accessibilityState` where stateful. Pattern: `src/components/ui/Button.tsx`.
- [ ] **8.4** Reduced-motion sweep: every decorative `withSpring`/`withTiming`/`entering`/`exiting` gated on `useReducedMotion()`. Pattern: `Button.tsx`.
- [ ] **8.5** i18n parity (§0) — 6× OK.
- [ ] **8.6** Final report: changed files by phase + cumulative device QA checklist: cold start → email login → phone login → fresh signup → 6-step onboarding ×3 langs → create/complete/undo/edit/delete habit → prayer strip → stats/analytics → social join via invite → store order → quests → theme toggle → language switch ×3 → sick/vacation modes → sign out/in.

---

## 9. KNOWN TRAPS

- `useToast()` only works under `ToastProvider` (root layout provides it). `ErrorBoundary` fallback must STAY theme-free — never "refactor" it onto AppText/Button.
- `(app)/_layout.tsx` redirects to onboarding whenever `!user || !user.onboardingCompleted` — update the store BEFORE navigating (§5.7).
- Toast container is `pointerEvents="box-none"` — required for the action button to be tappable; do not "fix" it back to `"none"`.
- `email.tsx` `handleAuth` routes existing users by `userDoc.onboardingCompleted` — the new onboarding must keep that flag's semantics.
- `authService.getUserDoc` returning `null` for new signups is EXPECTED, not an error.
- Older repo docs (`SCALE_AUDIT_10K_DAU.md`, previous specs, `intizom_design_revision_prompt.md`) describe outdated or aspirational state — THIS file wins. The app has NO AI features and NO focus timers; do not build them.
