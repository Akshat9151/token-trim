# TokenTrim

TokenTrim is a free LLM API cost analyzer built for Meterline that compares your workload across six providers, models downgrades, prompt caching, batch pricing, smart routing, and Meterline committed capacity without login required.

Live deployment: https://token-trim-beta.vercel.app/

## Quick Start

Install dependencies and run locally:

```bash
npm install
npm run dev
```

Run checks and tests:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Database Setup (Supabase)

Before enabling plain-English AI intake in local dev or Vercel production, run the SQL migration in your Supabase SQL Editor:

- [supabase/migrations/20261220_intake_limits.sql](./supabase/migrations/20261220_intake_limits.sql)

It creates `intake_daily_spend`, `intake_ip_windows`, and the atomic RPCs `reserve_intake_slot` and `reconcile_intake_spend`.

## Environment Variables

Copy `.env.example` to `.env.local` for local development and set the same variables in Vercel Project Settings (never prefix server secrets with `NEXT_PUBLIC_`):

| Variable | Required | Purpose |
|---|---|---|
| `AI_INTAKE_ENABLED` | Yes | Set to `"true"` to enable `/api/intake`, or `"false"` for manual-only mode |
| `GEMINI_API_KEY` | When `AI_INTAKE_ENABLED` is `"true"` | Server-side Google Gemini API key for `gemini-3.5-flash-lite` |
| `SUPABASE_URL` | When `AI_INTAKE_ENABLED` is `"true"` | Supabase project URL storing hashed IP limits and daily spend counters |
| `SUPABASE_SERVICE_ROLE_KEY` | When `AI_INTAKE_ENABLED` is `"true"` | Server-side Supabase service role key used to execute budget RPCs |
| `IP_HASH_SALT` | Recommended in production | Secret salt mixed into SHA-256 hashes of client IPs (falls back to `"token-trim-default-salt"` if unset) |

## Repository Documentation

- [BUILD_LOG.md](./BUILD_LOG.md) — Day-by-day engineering log, learnings, and assumptions
- [DEVLOG.md](./DEVLOG.md) — Milestone summary pointing to `BUILD_LOG.md`
- [PRICING_SOURCES.md](./PRICING_SOURCES.md) — Official per-provider model prices, check dates, and batch/cache rules
- [MODEL_TIERS.md](./MODEL_TIERS.md) — Tier placements, task eligibility, and routing split heuristics
- [PROMPTS.md](./PROMPTS.md) — Intake prompts, Zod schema bounds, and live prompt evaluation status
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System diagram, data flow, and abuse-protection bounds
- [TESTS.md](./TESTS.md) — Test inventory (`28` tests across `4` files) and commands
