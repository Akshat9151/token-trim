# TokenTrim

TokenTrim is a free LLM API cost analyzer built for Meterline that compares your workload across six providers, model downgrades, prompt caching, batch pricing, smart routing, and Meterline committed capacity without login required.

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

Run both SQL migrations in your Supabase project's SQL Editor (in chronological order):

1. [supabase/migrations/20261220_intake_limits.sql](./supabase/migrations/20261220_intake_limits.sql) — creates `intake_daily_spend`, `intake_ip_windows`, `reserve_intake_slot`, and `reconcile_intake_spend`.
2. [supabase/migrations/20261221_reports_and_leads.sql](./supabase/migrations/20261221_reports_and_leads.sql) — creates `reports`, `leads`, `report_ip_windows`, `lead_rate_windows`, `email_daily_quota`, RLS locks, and atomic RPC helpers (`check_report_rate_limit`, `check_lead_rate_limit`, `reserve_daily_email_slot`, `release_daily_email_slot`).

## Environment Variables

Copy `.env.example` to `.env.local` for local development and set the same variables in Vercel Project Settings (never prefix server secrets with `NEXT_PUBLIC_`):

| Variable | Required | Purpose |
|---|---|---|
| `AI_INTAKE_ENABLED` | Yes | Set to `"true"` to enable `/api/intake`, or `"false"` for manual-only mode |
| `GEMINI_API_KEY` | When `AI_INTAKE_ENABLED` is `"true"` | Server-side Google Gemini API key for `gemini-3.5-flash-lite` |
| `SUPABASE_URL` | Yes for intake, reports, and leads | Supabase project URL for rate limits, reports, and leads |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes for intake, reports, and leads | Server-side Supabase service role key executing RPCs and RLS-protected inserts |
| `IP_HASH_SALT` | Recommended in production | Secret salt mixed into SHA-256 hashes of client IPs and emails (defaults to `"token-trim-default-salt"` if unset) |
| `RESEND_API_KEY` | When sending lead report emails | Server-side Resend API key used by `POST /api/leads` |
| `EMAIL_FROM` | Optional (defaults to `TokenTrim <reports@khetitak.in>`) | Verified sender address in Resend |
| `SITE_URL` | Recommended in production | Public origin (`https://token-trim-beta.vercel.app`) for canonical OG image URLs and email links |

### Resend Domain Verification (`khetitak.in`) & Daily Email Cap

- **Sender domain setup:** In your Resend dashboard, add `khetitak.in` (or a subdomain like `mail.khetitak.in`) under Domains, publish the exact SPF (`TXT`), DKIM (`TXT`/`CNAME`), and DMARC (`TXT`) DNS records shown by Resend at your DNS registrar, and click **Verify DNS Records**. Until verification completes, Resend restricts free-tier accounts to emailing only the account owner's verified email address.
- **Global daily email cap:** `POST /api/leads` enforces a `50` emails per UTC day cap (`reserve_daily_email_slot`). If that cap is reached or Resend fails, the lead is still saved first, emailing is skipped, and the public `/r/[id]` link stays visible on screen.

## Repository Documentation

- [BUILD_LOG.md](./BUILD_LOG.md) — Day-by-day engineering log, learnings, and assumptions
- [DEVLOG.md](./DEVLOG.md) — Milestone summary pointing to `BUILD_LOG.md`
- [RETRO.md](./RETRO.md) — Five retrospective reflection prompts
- [PRICING_SOURCES.md](./PRICING_SOURCES.md) — Official per-provider model prices, check dates, and batch/cache rules
- [MODEL_TIERS.md](./MODEL_TIERS.md) — Tier placements, task eligibility, and routing split heuristics
- [PROMPTS.md](./PROMPTS.md) — Intake prompts, Zod schema bounds, and live prompt evaluation status
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System diagram, data flow, stored data policy, and abuse-protection bounds
- [TESTS.md](./TESTS.md) — Test inventory (`40` tests across `6` files) and commands
- [LANDING_COPY.md](./LANDING_COPY.md) — Hero, mocked social proof, and factual 5-question FAQ synced with `src/app/page.tsx`
- [GTM.md](./GTM.md) — Target buyer, verified communities, and zero-budget 30-day launch plan
- [UNIT_ECONOMICS.md](./UNIT_ECONOMICS.md) — Customer LTV, channel CAC, funnel rates, and 18-month `$1M ARR` math
- [METRICS.md](./METRICS.md) — North Star metric, three input metrics, instrumentation, and pivot threshold
- [CUSTOMER_CONVERSATIONS.md](./CUSTOMER_CONVERSATIONS.md) — Structured customer interview log template (`0 of 3` completed)
