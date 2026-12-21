# Automated Test Suite

Run all Vitest tests with:

```bash
npm test
```

Run a single test file directly with:

```bash
npx vitest run src/lib/leads/leadsRoute.test.ts
```

Run lint, TypeScript type-checking, and production build with:

```bash
npm run lint
npm run typecheck
npm run build
```

## Test Files (40 tests across 6 files)

1. `src/lib/engine/currentCost.test.ts` (4 tests)
   - Calculates monthly input, output, and total spend from verified per-1M token pricing.
   - Verifies zero cost when `requestsPerMonth` is zero.
   - Throws `UnknownModelError` for unknown models or provider mismatches.
   - Throws `RangeError` for negative request counts.

2. `src/lib/engine/optimizeWorkload.test.ts` (8 tests)
   - Proves lever savings are strictly additive (`downgrade + caching + batch + routing === baseline - optimised`) with zero double-counting.
   - Verifies cached prefix input tokens are never discounted a second time by batch pricing even at `batchableShare = 1.0`.
   - Confirms `must_stay_frontier` disallows mid/small downgrades and disables easy-query routing.
   - Enforces the `agentic_multi_step` tier floor even on `cheapest_that_works`.
   - Verifies models without caching or batch discounts return zero caching and batching savings.
   - Confirms zero-request lines yield zero cost across all levers without `NaN`.
   - Disables cache-hit assumptions below 100 requests/month and flags `<$50/mo` savings honestly as `low_already_efficient`.
   - Aggregates multi-line reports, annual savings, Meterline 20% committed discount math, and `high_meterline` classification (`>=$1,000/mo`).

3. `src/lib/intake/schema.test.ts` (7 tests)
   - Validates well-formed LLM output including per-field `"stated"` and `"inferred"` flags.
   - Extracts JSON cleanly when wrapped in Markdown code fences or commentary.
   - Maps uncatalogued or legacy model names (such as `gpt-4o-legacy`) safely to `modelId: null` marked `"inferred"`.
   - Rejects negative or out-of-range numbers (`requestsPerMonth < 0`, `repeatedPrefixShare > 1`).
   - Rejects unknown `taskType` and `qualityRequirement` enum values.
   - Returns `invalid_json` cleanly on non-JSON prose output.
   - Rejects descriptions longer than 1,000 characters in `IntakeRequestSchema`.

4. `src/lib/intake/intakeRoute.test.ts` (9 tests, mocked provider and in-memory store)
   - Returns HTTP 503 (`ai_disabled`) when `AI_INTAKE_ENABLED` is not `"true"`, without calling the model.
   - Rejects >1,000-char descriptions with HTTP 400 (`input_too_long`) before calling storage or the model.
   - Calls mocked Gemini output, validates Zod schema, and reconciles exact token spend against the reserved budget.
   - Retries once on invalid JSON and returns HTTP 502 (`intake_parse_failed`) when both attempts fail.
   - Returns HTTP 504 (`provider_timeout`) when retries time out.
   - Stops immediately without retrying on non-retryable 4xx provider HTTP errors.
   - Blocks the `(N+1)`th request from an IP with HTTP 429 (`rate_limited`) before invoking the provider.
   - Blocks requests with HTTP 503 (`spend_cap_reached`) when daily spending plus reservation would exceed the `$2.00` app cap.
   - Fails closed with HTTP 503 (`storage_unavailable`) when shared storage credentials are missing.

5. `src/lib/reports/reportsRoute.test.ts` (5 tests, mocked report store)
   - Verifies 12-character URL-safe report IDs are unique and validates strict ID format rejection.
   - Proves `buildPublicReportView` strips `email`, `company`, `role`, and nested lead arrays using strict field allowlisting.
   - Proves `POST /api/reports` ignores client-supplied `result` numbers and recomputes savings deterministically on the server.
   - Verifies per-IP rate limiting returns HTTP 429 (`rate_limited`).
   - Rejects oversized payloads (>32 KB) with HTTP 413 (`body_too_large`) before querying storage.

6. `src/lib/leads/leadsRoute.test.ts` (7 tests, mocked lead store and mocked Resend email sender)
   - Rejects invalid emails and over-long optional fields (`company`, `role`) via `LeadRequestSchema`.
   - Drops honeypot-filled (`companyWebsite`) submissions without saving leads or sending email.
   - Saves the lead row before sending a plain Resend email containing the public `/r/[id]` link with no tracking pixels.
   - Keeps the lead saved and returns HTTP 200 (`emailStatus: "failed"`) with the report link visible when email delivery fails, while releasing the daily email slot.
   - Suppresses duplicate `(reportId, email)` rows and skips sending a second email.
   - Enforces per-email (`3/day`) and per-IP (`5/10m`) limits with HTTP 429 before writing leads or sending mail.
   - Saves the lead and skips emailing (`emailStatus: "cap_reached"`) with the report link returned when the `50/UTC-day` global email cap is hit.
