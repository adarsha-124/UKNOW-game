# UKNOW — Show 'Em No Mercy

A production-ready online multiplayer browser card game implementing the **exact 168-card deck and rules of UNO Show 'Em No Mercy**, built with React, Vite, TypeScript, Tailwind CSS, Framer Motion, Web Audio API, and Supabase (Postgres + Anonymous Auth + Edge Functions / Realtime).

---

## Features

- **Exact 168-Card Deck:**
  - **144 Colored Cards** (36 each in Red, Yellow, Green, Blue): `0`–`9` (×2 each), `Skip` (×3), `Reverse` (×3), `Draw 2` (×3), `Draw 4` (×2), `Skip Everyone` (×2), `Discard All` (×3).
  - **24 Wild Cards**: `Wild Reverse Draw 4` (×8), `Wild Draw 6` (×4), `Wild Draw 10` (×4), `Wild Color Roulette` (×8).
- **Exact No Mercy Gameplay:**
  - **25-Card Mercy Elimination:** Immediate elimination at 25+ cards (plus +250 winner bonus per Mercy knockout).
  - **Equal-or-Higher Stacking:** Stack `+2`, `+4`, `Wild Reverse +4`, `Wild +6`, `Wild +10` across colors; `Wild Color Roulette` cannot stack.
  - **2-Player Edge Cases:** `Reverse` and `Wild Reverse Draw 4` act as Skip in 2-player mode (`Wild Reverse +4` bounces back to the caster unless stacked!).
  - **Special Cards:** `0` Pass Hands, `7` Swap Hands modal, `Discard All`, `Skip Everyone`, and private-reveal `Wild Color Roulette` (victim chooses color; Wild cards do not stop the draw).
  - **Single-Card Draw:** Normal-turn draw pulls 1 card—auto-passes if unplayable, or lets you immediately play or keep & pass if playable.
  - **UKNOW! & Catch!:** Pre-arm at 2 cards or shout at 1 card before an opponent catches you for +2 penalty cards.
  - **Zero Deadlocks:** 90-second turn/modal timer with deterministic auto-fallback for 2–10 players.
- **Session Recovery:** Guest session IDs & room metadata persist in `localStorage` so refreshing reconnects you cleanly to your exact seat and hand.
- **Audio Synthesizer:** Procedural Web Audio API sound effects (card snap, draw pop, scaling stack tension, UKNOW fanfare, Mercy buzzer, victory chime) with mute toggle.

---

## Quick Start

### 1. Install dependencies & run locally (Solo vs AI Bots works immediately)

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Without any `.env` file, **Solo vs AI Bots** works out of the box using the exact authoritative game engine.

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

#### Option A: Zero-SQL Host-Validated Realtime Mode
With just the two `.env` keys above (`VITE_MULTIPLAYER_MODE=auto` or `realtime`), friends can create and share `?room=XXXXXX` links immediately over Supabase Realtime Broadcast & Presence.

#### Option B: Full Server-Authoritative Mode (Anti-Cheat Postgres + Edge Function)
For strict server-side deck/hand isolation (so even the host cannot inspect the draw pile):

1. Run the SQL migration in your Supabase SQL Editor:
   - [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)
2. Deploy the Edge Function using the Supabase CLI:
   ```bash
   supabase functions deploy uknow-action
   ```
3. Set `VITE_MULTIPLAYER_MODE=auto` (or `server`) in `.env`.

---

## Scripts

```bash
npm run dev      # Start Vite dev server
npm run build    # Type-check and build production bundle
npm run test     # Run Vitest unit tests covering all 168 cards & edge cases
```
