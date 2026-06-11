# INTIZOM 2.0 Monorepo

INTIZOM 2.0 is an Islamic habit-tracking platform designed to help users establish consistent habits, track prayer times, and build social family circles.

## Project Structure
- `apps/mobile`: Expo (React Native) app, supporting offline-first tracking, dark mode, custom notification logic, and native/web payment integration.
- `apps/functions`: Firebase Cloud Functions (Node 20, v2) managing daily calculations, streaks, and weekly tokens.
- `apps/telegram-bot`: Node/Express Telegraf companion bot ready for Google Cloud Run.
- `packages/shared-types`: Common TypeScript definitions for Firestore database models.
- `packages/prayer-utils`: Pure astronomical prayer time calculation library with Uzbekistan fallbacks.
- `packages/config`: Common build configurations (ESLint, TSConfig, Prettier).

## Getting Started
1. Run `npm install` at the root.
2. Build all packages: `npm run build` or `npx turbo run build`.
3. To start development servers: `npm run dev` or `npx turbo run dev`.
