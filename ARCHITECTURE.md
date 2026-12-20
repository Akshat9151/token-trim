# Architecture

## System Overview

```mermaid
flowchart LR
  User["Visitor Browser"] --> Page["Next.js App Router UI"]
  Page -->|"Manual workload or reviewed draft"| Storage["Browser localStorage"]
  Page -->|"POST /api/intake (plain text <= 1000 chars)"| Route["Intake Route Handler"]
  Route -->|"1. Check AI_INTAKE_ENABLED & Zod length"| Route
  Route -->|"2. Atomic reserve_intake_slot (IP hash + $2/day cap)"| Supabase["Supabase Postgres RPC"]
  Route -->|"3. Bounded call (10s timeout, max 800 tokens)"| Gemini["Google Gemini REST API"]
  Route -->|"4. Strip fences + Zod validate"| Schema["IntakeOutputSchema"]
  Schema -->|"Editable Inferred Review Screen"| Page
  Route -->|"5. Reconcile actual token USD cost"| Supabase
  Page -->|"Confirmed WorkloadLine[]"| Engine["Deterministic Cost Engine"]
  Engine --> Catalog["Verified 6-Provider Model Catalog"]
```

## Data Flow: Plain-English Intake to Final Cost Report

1. A visitor enters plain-English text (up to 1,000 characters) or edits the manual workload form directly.
2. When clicking **Fill form with AI**, `POST /api/intake` verifies `AI_INTAKE_ENABLED === "true"` and validates request length via `IntakeRequestSchema`.
3. Before calling Gemini, the route hashes the client IP (`SHA-256(IP_HASH_SALT + ip)`) and calls Postgres RPC `reserve_intake_slot` in Supabase to check per-IP limits (5 per 10 minutes, 20 per UTC day) and atomically reserve the worst-case two-attempt cost (`$0.0055`) against the `$2.00/day` application spend cap.
4. `callGeminiIntake` sends the delimited text to `gemini-3.5-flash-lite` with `temperature: 0`, `maxOutputTokens: 800`, `responseMimeType: "application/json"`, and a 10-second timeout (at most 1 retry on retryable timeout/5xx/parse errors).
5. Output is validated strictly by `parseIntakeModelOutput` (Zod schema). In the `finally` block, `reconcile_intake_spend` updates actual token spend (`$0.30/1M` input, `$2.50/1M` output) and releases unused reservation.
6. The UI shows an editable review screen highlighting every `"inferred"` field and any uncatalogued model (`null`). No cost math runs until the user presses **Confirm & calculate costs**, which writes validated lines into browser `localStorage` and runs `optimizeWorkloadReport`.

## Why This Stack

- **Next.js App Router + TypeScript:** Single codebase for server-only API routes (`GEMINI_API_KEY` never enters the client bundle), static/SSR UI pages, and future public report URLs.
- **Deterministic Engine Outside React & Outside LLMs:** Pure TypeScript functions in `src/lib/engine/` keep all pricing math unit-testable, fast, and immune to model hallucination.
- **Supabase Postgres for Abuse Protection & Reports:** Serverless Vercel functions cannot share in-memory rate-limit counters. Using Postgres `FOR UPDATE` row locks via RPC enforces concurrency-safe daily caps now while reusing the same database for Day 4 lead capture and shareable reports.

## Abuse Protection and Cost Safety Bounds

- **Hard input & output limits:** Max 1,000 input characters, 800 max output tokens, `temperature: 0`, 10-second `AbortSignal.timeout`, max 1 retry.
- **Fail-closed caps:** Missing `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` rejects AI requests with HTTP `503` (`storage_unavailable`) instead of bypassing rate limits.
- **Cap behavior:** Exceeding per-IP quotas returns HTTP `429` (`rate_limited`); hitting the `$2.00/day` app cap (well under the `$5.00/day` hard ceiling) returns HTTP `503` (`spend_cap_reached`). In both cases the UI surfaces a friendly banner and directs the user to the manual form below.

## Scaling to 10,000 Reports per Day

- At 10,000 intake calls/day on `gemini-3.5-flash-lite` (~1,000 input + ~350 output tokens each), daily LLM spend would be roughly `$11.75/day`; we would cache normalized description SHA-256 hashes in Redis before hitting Postgres/Gemini (eliminating repeated spend on identical demo strings), offload write logging asynchronously, and gate higher caps behind authenticated tiers.
