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

Apply the Supabase SQL migration in `supabase/migrations/20261220_intake_limits.sql` before enabling AI intake in production.

## Environment Variables

Copy `.env.example` to `.env.local` for local development and configure the same keys in Vercel Project Settings (never prefix secrets with `NEXT_PUBLIC_`):

| Variable | Required | Purpose |
|---|---|---|
| `AI_INTAKE_ENABLED` | Yes | Set to `true` to enable `/api/intake`, or `false` to run the manual form only |
| `GEMINI_API_KEY` | When AI intake is `true` | Server-side Google Gemini API key for `gemini-3.5-flash-lite` |
| `SUPABASE_URL` | When AI intake is `true` | Supabase project URL storing hashed IP rate limits and daily spend counters |
| `SUPABASE_SERVICE_ROLE_KEY` | When AI intake is `true` | Server-side Supabase service role key used to call atomic RPC budget checks |
| `IP_HASH_SALT` | Recommended | Secret salt mixed into SHA-256 hashes of client IP addresses |
