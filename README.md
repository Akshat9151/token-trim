# TokenTrim

TokenTrim is a free LLM API cost analyzer built for Meterline that helps engineering leads, AI product builders, and SaaS founders benchmark monthly spend without logging in. You can enter workloads in plain English or manually across six verified providers, inspect sequential downgrade, caching, batch, and routing savings without double-counting, and share read-only cost reports or request a Meterline capacity review.

- **Live deployment:** https://token-trim-beta.vercel.app/
- **Demo video:** Pending user recording — record a 2–3 minute walkthrough using [docs/demo_script.md](./docs/demo_script.md) and replace this line with your public Loom or YouTube URL before submitting.

## Screenshots

![TokenTrim hero section, plain-English workload intake box, and manual workload editor on the deployed landing page](./docs/screenshots/01-home-and-form.png)

![TokenTrim deterministic cost and savings breakdown showing current spend, optimised spend, Meterline 20% capacity banner, and sequential lever chart](./docs/screenshots/02-cost-breakdown.png)

![TokenTrim per-line recommendation card and top three eligible model options comparison table](./docs/screenshots/03-model-comparison.png)

![TokenTrim dynamic 1200x630 Open Graph social share preview card served by /r/[id]/opengraph-image](./docs/screenshots/04-og-card.png)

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

## Deploy on Vercel

1. Import the public GitHub repository (`Akshat9151/token-trim`) in Vercel with Next.js defaults (`npm run build`).
2. Add the server-side environment variables listed under **Environment Variables** below in Vercel Project Settings (Production and Preview as needed).
3. Apply both SQL migrations under `supabase/migrations/` in chronological order in your Supabase SQL Editor, verify your `EMAIL_FROM` domain DNS records in Resend, and trigger a fresh production deployment so serverless API routes pick up the configured variables.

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
- [docs/demo_script.md](./docs/demo_script.md) — 2.5-minute walkthrough script for recording the submission video

## Decisions

Five real engineering and product trade-offs made while building TokenTrim:

1. **Together AI Serverless instead of Groq for open-weight hosting:** Groq's public model docs listed self-serve Llama endpoints as `"Contact Sales"` without published per-1M token rates (`2026-12-19`), so we used Together AI Serverless (`Muse-Spark-Open-816B-A42B`, `Muse-Glimmer-30B`, `Qwen/Qwen3.5-9B`) where prices are public. **What it cost us:** Together's async batch table lists audio models rather than these chat models, so open-weight rows carry `0%` batch discount in calculations.
2. **Supabase Postgres RPCs instead of Redis for rate limits and spend caps:** Running atomic `FOR UPDATE` Postgres functions (`reserve_intake_slot`, `reserve_daily_email_slot`) let Day 3 caps (`$2.00/day`), Day 4 `reports`/`leads`, and `50/UTC-day` email quotas live inside one free-tier Postgres database. **What it cost us:** Slightly higher latency per rate-limited API call than an in-memory edge Redis store (`~20–50 ms` Postgres round-trip) and manual cleanup of historical rate-window buckets until a TTL job is added.
3. **Layered server abuse controls without Cloudflare Turnstile:** Combining strict request byte caps, Zod length limits, honeypot detection, salted SHA-256 IP/email rate windows, `(report_id, email)` database uniqueness, and a `50/UTC-day` email cap avoided loading external Turnstile scripts. **What it cost us:** Automated callers that submit valid non-honeypot payloads still consume per-IP slots until hitting HTTP `429` rather than being challenged interactively on the client.
4. **Disabling `cacheComponents` / `partialPrefetching` and switching to system fonts:** Disabling experimental `cacheComponents` and `partialPrefetching` in `next.config.ts` with `force-dynamic` on `/r/[id]` fixed false `HTTP 200 PRERENDER` responses on missing report IDs, while replacing downloaded Google Fonts with a system font stack cut render-blocking requests during mobile Lighthouse testing. **What it cost us:** Dynamic `/r/[id]` pages hit the origin server on each view instead of static shell caching, and the UI uses OS sans and monospace typography instead of custom webfont branding.
5. **Splitting client constants from Zod schemas and bounding AI intake with `gemini-3.5-flash-lite`:** Extracting plain arrays and lengths into client-safe constant modules stripped `zod` from browser JS bundles, while pinning `POST /api/intake` to `gemini-3.5-flash-lite` (`temperature: 0`, `maxOutputTokens: 800`, `$0.0055` worst-case pre-reservation) keeps abuse risk tiny even at peak rate limits. **What it cost us:** Schema limits must stay aligned across constant files and Zod schemas, and ambiguous multi-workload inputs rely on the editable pre-calculation review UI rather than slower frontier reasoning.
