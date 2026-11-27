# UKNOW — Zero Mercy & Two Side

A production-ready online multiplayer browser card game platform featuring two complete modes—**UKNOW: Zero Mercy** (168-card ruthless stacking & 25-card Mercy elimination) and **UKNOW: Two Side** (112-card double-sided Light & Dark deck)—built with React, Vite, TypeScript, Tailwind CSS, Framer Motion, Web Audio API, and Supabase (Postgres + Anonymous Auth + Edge Functions / Realtime).

---

## Game Modes

### 1. UKNOW: Zero Mercy
- **Exact 168-Card Deck:**
  - **144 Colored Cards** (36 each in Red, Yellow, Green, Blue): `0`–`9` (×2 each), `Skip` (×3), `Reverse` (×3), `Draw 2` (×3), `Draw 4` (×2), `Skip Everyone` (×2), `Discard All` (×3).
  - **24 Wild Cards:** `Wild Reverse Draw 4` (×8), `Wild Draw 6` (×4), `Wild Draw 10` (×4), `Wild Color Roulette` (×8).
- **25-Card Mercy Elimination:** Immediate elimination at 25+ cards (+250 winner bonus per knockout).
- **Equal-or-Higher Draw Stacking:** Stack `+2`, `+4`, `Wild Reverse +4`, `Wild +6`, `Wild +10` across colors; `Wild Color Roulette` is non-stackable.
- **Special Mechanics:** `0` Pass Hands, `7` Swap Hands modal, `Discard All`, `Skip Everyone`, 2-player `Wild Reverse Draw 4` bounce-back, and private-reveal `Wild Color Roulette`.

### 2. UKNOW: Two Side
- **112 Double-Sided Cards (`light` & `dark` faces on every card):**
  - **Light Side (Red, Blue, Green, Yellow):** `1`–`9` (×2 each), `Draw One (+1)`, `Reverse`, `Skip`, `Flip` (×2 each), `Wild` (×4), `Wild Draw Two (+2)` (×4).
  - **Dark Side (Pink, Teal, Orange, Purple):** `1`–`9` (×2 each), `Draw Five (+5)`, `Reverse`, `Skip Everyone`, `Flip` (×2 each), `Wild` (×4), `Wild Draw Color` (×4).
- **Flip the Table:** Playing a `Flip` card flips the active side (`light` ↔ `dark`), flipping all hands, the draw deck, and the discard pile!

### Platform Features
- **2–10 Players + AI Bots:** Full support for 2 to 10 seated players or solo testing against smart AI bots.
- **Single-Card Draw & UKNOW! / Catch!:** Call `UKNOW!` at 2 cards (pre-arm) or 1 card before opponents click `Catch!` for a +2 penalty.
- **Zero Deadlocks & Session Recovery:** 90-second turn timer with deterministic auto-fallback and `localStorage` guest seat recovery.

---

## Quick Start

### 1. Install dependencies & run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Without any `.env` file, **Solo vs AI Bots** works immediately for both modes.

### 2. Enable Online Multiplayer Across Devices (Supabase)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **Authentication → Providers / Settings**, enable **Anonymous Sign-Ins**.
3. Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_MULTIPLAYER_MODE=auto
```

- **Zero-SQL Realtime Mode:** Works immediately with just the two `.env` keys via Supabase Realtime Broadcast & Presence.
- **Full Server-Authoritative Mode:** Run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) in your Supabase SQL Editor and deploy [`supabase/functions/uknow-action/index.ts`](supabase/functions/uknow-action/index.ts) via `supabase functions deploy uknow-action`.

---

## Scripts

```bash
npm run dev      # Start Vite dev server
npm run build    # Type-check and build production bundle
npm test         # Run Vitest unit tests
```
