# StartupSim — Business Simulation Game

A single-player, turn-based startup simulation inspired by the MIT CleanStart game. Each turn represents one business quarter. The player makes hiring, pricing, and salary decisions, advances the turn, and reviews outcomes computed entirely server-side.

## Tech Stack

- **Frontend:** Next.js (App Router) with CSS Modules
- **Backend:** Next.js API Routes + Supabase (PostgreSQL)
- **Auth:** Supabase Auth (email/password)

## Setup
```bash
# 1. Clone and install
git clone <repo-url> && cd startup-sim
npm install

# 2. Configure environment
cp .env.local.example .env.local
# Edit .env.local with your Supabase URL, anon key, and service role key

# 3. Run the SQL migration in Supabase SQL Editor (see below)

# 4. Start dev server
npm run dev
```

### Supabase SQL Migration

Run this in **Supabase Dashboard → SQL Editor → New Query**:
```sql
CREATE TABLE games (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  cash BIGINT DEFAULT 1000000,
  engineers INTEGER DEFAULT 4,
  sales_staff INTEGER DEFAULT 2,
  product_quality FLOAT DEFAULT 50,
  year INTEGER DEFAULT 1,
  quarter INTEGER DEFAULT 1,
  history JSONB DEFAULT '[]'::jsonb,
  status TEXT DEFAULT 'playing',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own games" ON games
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own games" ON games
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own games" ON games
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own games" ON games
  FOR DELETE USING (auth.uid() = user_id);
```

### Environment Variables

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (public) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only, never exposed to client) |

Find the service role key in: **Supabase Dashboard → Settings → API → service_role (secret)**

## Architecture

### Server-Authoritative State

The simulation model runs exclusively in API routes (`/api/game/advance`). The client sends decisions (price, hiring, salary) and receives computed results. This satisfies the spec requirement: "Clients must not compute simulation outcomes."

### API Surface

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/game/create` | POST | Create initial game for a user |
| `/api/game/load` | POST | Load user's current game state |
| `/api/game/advance` | POST | Submit decisions, run simulation, persist state |
| `/api/game/reset` | POST | Reset game to initial state (play again) |

### Data Model

Single `games` table with one row per user. The `history` column (JSONB) stores the last 4 quarters of results for dashboard charts. RLS policies ensure users can only access their own game data.

### Auth Flow

1. User signs up / logs in via Supabase Auth (client-side SDK)
2. On login, a game is created if none exists
3. Session persists via Supabase's built-in token refresh
4. Page refresh → session restored → game state loaded from DB

### Simulation Model

Implemented exactly as specified:

- `salary_cost = salary_pct / 100 * 30,000`
- `quality += engineers * 0.5` (cap: 100)
- `demand = quality * 10 - price * 0.0001` (floor: 0)
- `units = floor(demand * sales_staff * 0.5)`
- `revenue = price * units`
- `net_income = revenue - total_payroll`
- `cash = cash + net_income`
- `new_hire_cost = new_hires * 5,000` (one-time, deducted from cash)

No modifications were made to the model constants.

## What Was Built

- Email/password authentication with session persistence
- Quarterly decision panel (price, engineers, sales, salary sliders)
- Server-side simulation with state persisted to Supabase
- Dashboard with cash, revenue, net income, headcount, and mini-charts (last 4 quarters)
- Office visualization with color-coded engineering/sales desks
- Win (Year 10 + cash > 0) and lose (cash ≤ 0) states with cumulative profit
- Full page reload preserves game state

## Tradeoffs & Descoping Decisions

1. **Service role key in API routes:** API routes use a server-side Supabase client with the service role key to bypass RLS. In production, I would validate the user's JWT in each API route and use a per-request authenticated client instead. This was a pragmatic choice to avoid the complexity of middleware-based auth forwarding within the time constraint.

2. **No middleware auth guard:** Route protection is handled client-side (redirect if no session). A production app would use Next.js middleware to block unauthenticated requests at the edge.

3. **History stored as JSONB:** The last 4 quarters are stored in a single JSONB column rather than a separate `turns` table. This simplifies queries but limits historical analysis. For a production game with analytics needs, a normalized `turns` table would be better.

4. **No input debouncing on sliders:** Rapid slider changes could theoretically cause state issues, but since decisions are only submitted on "Advance Quarter" click, this is not a practical concern.

5. **No deployment:** Focused on a working local implementation rather than deployment. The app is deployment-ready on Vercel with standard Next.js configuration.

## Known Issues

- Office visualization grid is fixed at 10 desks per wing; if headcount exceeds 10, the grid expands dynamically but layout may be less visually balanced at very high counts.
- Chart scaling is relative and may not be perfectly proportional for extreme cash values.