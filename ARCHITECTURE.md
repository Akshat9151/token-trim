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

1. **Manual or Preset Entry (`TokenTrimWorkspace.tsx`, `WorkloadLineEditor.tsx`):** Visitors enter or edit workload lines directly in the browser, backed by `localStorage` (`token-trim:workload-v1`) with one-click presets (`presets.ts`).
2. **Plain-English AI Intake (`PlainEnglishIntake.tsx` + `POST /api/intake`):** When a visitor enters up to `1,000` characters and submits, the server checks `AI_INTAKE_ENABLED === "true"` and validates `IntakeRequestSchema`.
3. **Atomic Budget Reservation (`budgetStore.ts` + `supabase/migrations/20261220_intake_limits.sql`):** The route hashes the client IP (`SHA-256` with `IP_HASH_SALT`) and calls Postgres RPC `reserve_intake_slot` (`FOR UPDATE` row lock) to enforce `5` requests per 10-minute UTC window, `20` requests per UTC day, and a `$2.00/day` shared app cap by reserving the worst-case two-attempt cost (`$0.0055`) before calling Gemini.
4. **Bounded Provider Call (`geminiClient.ts`):** `callGeminiIntake` sends `<workload_description>` delimited text to `gemini-3.5-flash-lite` (`temperature: 0`, `maxOutputTokens: 800`, `responseMimeType: "application/json"`, `10s` `AbortSignal.timeout`, max `1` retry on timeout or retryable `5xx`/`408`/parse errors).
5. **Strict Validation & Spend Reconciliation (`schema.ts` + `route.ts`):** Output passes `parseIntakeModelOutput` (strips Markdown fences + validates `IntakeOutputSchema`, mapping uncatalogued models to `modelId: null`). In a `finally` block, `reconcile_intake_spend` records actual `usageMetadata` token cost (`$0.30/1M` input, `$2.50/1M` output, falling back to `2,500`/`800` ceilings if omitted and charging max tokens on timeouts) and releases unused reservation.
6. **Review-Before-Calculate Gate:** Extracted lines open in an editable review panel highlighting `"inferred"` fields and `null` models. Zero cost calculations run until the user clicks confirm.
7. **Deterministic Multi-Lever Cost Engine (`src/lib/engine/currentCost.ts`, `optimizeWorkload.ts`):** Confirmed lines compute baseline spend and evaluate four sequential, non-double-counted optimization levers (model downgrade, prompt caching, batch discount on non-cached tokens only, and easy-query routing) plus the optional Meterline `20%` committed discount, rendered in `CostResultsPanel.tsx`.

## Why This Stack

- **Next.js App Router + TypeScript:** Single codebase for server-only API routes (`GEMINI_API_KEY` never enters the client bundle) and reactive client calculation UI.
- **Deterministic Engine Outside React & Outside LLMs:** Pure TypeScript functions in `src/lib/engine/` keep all math unit-testable and isolated from LLM hallucination.
- **Supabase Postgres for Abuse Protection & Reports:** Serverless Vercel functions cannot share in-memory counters; Postgres `FOR UPDATE` RPC locks keep daily spending safe under concurrency while reusing the same database planned for Day 4 lead capture and reports.

## Abuse Protection, Latency Bounds, and Cap Behavior

- **Prompt & runtime bounds:** `1,000` char input cap, `800` max output tokens, `temperature: 0`, `10,000ms` timeout per attempt, max `2` attempts total (never retrying non-retryable 4xx errors).
- **Fail-closed error mapping (`POST /api/intake`):**
  - `AI_INTAKE_ENABLED` not `"true"`: returns HTTP `503` (`ai_disabled`)
  - Missing `GEMINI_API_KEY`: returns HTTP `503` (`missing_api_key`)
  - Missing or failing Supabase RPC storage: returns HTTP `503` (`storage_unavailable`)
  - Input over `1,000` chars or malformed JSON body: returns HTTP `400` (`input_too_long` / `invalid_request`)
  - Over `5` req / 10m or `20` req / day per IP hash: returns HTTP `429` (`rate_limited`)
  - App daily total + `$0.0055` reserve over `$2.00` app cap (headroom under `$5.00` hard max): returns HTTP `503` (`spend_cap_reached`)
  - Provider retries timed out: returns HTTP `504` (`provider_timeout`)
  - Unparseable JSON/schema after retry or upstream HTTP failure: returns HTTP `502` (`intake_parse_failed` / `provider_error`)
- **UI fallback:** On any non-200 status (`rate_limited`, `spend_cap_reached`, `ai_disabled`, `storage_unavailable`, timeout, parse error), the UI renders an accessible `aria-live` status banner and directs the visitor to the manual workload editor below.

## Scaling to 10,000 Reports per Day

- At 10,000 intake calls/day on `gemini-3.5-flash-lite` (~1,000 input + ~350 output tokens each), daily LLM spend would be roughly `$11.75/day`; we would cache normalized description SHA-256 hashes in Redis before hitting Postgres/Gemini (eliminating repeated spend on identical demo strings), offload write logging asynchronously, and raise or gate caps behind authenticated tiers.
