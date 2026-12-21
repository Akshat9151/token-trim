# Architecture

## System Overview

```mermaid
flowchart LR
  User["Visitor Browser"] --> Page["Next.js App Router UI"]
  Page -->|"Manual workload or reviewed draft"| Storage["Browser localStorage"]
  Page -->|"POST /api/intake (plain text <= 1000 chars)"| Intake["Intake Route Handler"]
  Intake -->|"Atomic reserve_intake_slot ($2/day cap)"| Supabase["Supabase Postgres"]
  Intake -->|"Bounded call (10s timeout, max 800 tokens)"| Gemini["Google Gemini REST API"]
  Page -->|"POST /api/reports (lines only)"| ReportsApi["Reports Route Handler"]
  ReportsApi -->|"Recompute deterministically + save"| Engine["Deterministic Cost Engine"]
  Engine --> Supabase
  Page -->|"POST /api/leads (email, optional company/role)"| LeadsApi["Leads Route Handler"]
  LeadsApi -->|"1. Save lead first + check 50/day email cap"| Supabase
  LeadsApi -->|"2. Send plain link email"| Resend["Resend REST API"]
  Visitor["Shared Link Visitor"] --> PublicPage["/r/[id] & /r/[id]/opengraph-image"]
  PublicPage -->|"Reads reports table only (no leads)"| Supabase
```

## Data Flow: Plain-English Intake, Shareable Reports, and Lead Capture

1. **Manual or Preset Entry (`TokenTrimWorkspace.tsx`, `WorkloadLineEditor.tsx`):** Visitors enter or edit workload lines in the browser, persisted in `localStorage` (`token-trim:workload-v1`) with one-click presets (`presets.ts`).
2. **Plain-English AI Intake (`PlainEnglishIntake.tsx` + `POST /api/intake`):** When `AI_INTAKE_ENABLED === "true"`, plain text up to `1,000` characters passes Zod validation, hashed-IP rate checks, and atomic `$2.00/day` budget reservation (`reserve_intake_slot`) before calling `gemini-3.5-flash-lite` (`temperature: 0`, `maxOutputTokens: 800`, `10s` timeout, max `1` retry). Extracted values enter an editable review screen flagging `"inferred"` fields before any cost math runs.
3. **Deterministic Multi-Lever Engine (`src/lib/engine/currentCost.ts`, `optimizeWorkload.ts`):** Confirmed lines compute baseline spend and evaluate four sequential levers (downgrade, caching, batch on uncached tokens only, easy-query routing) plus the Meterline `20%` flat discount tier.
4. **Shareable Report Creation (`POST /api/reports`):** Accepts validated `lines` (`CreateReportRequestSchema`, `32 KB` max body) and intentionally discards any client-calculated results. The server recomputes `optimizeWorkloadReport(lines)`, stamps catalog `pricing_checked_on`, generates a 12-character URL-safe random ID (`src/lib/reports/reportId.ts`), and stores only `{ id, workload, result, pricing_checked_on }` in `reports`.
5. **Public Report & OG Card (`/r/[id]` and `/r/[id]/opengraph-image`):** Server-rendered route (`export const instant = false` so invalid or missing IDs return true HTTP `404`). Reads only the `reports` table through `buildPublicReportView`, which allowlists non-PII fields. Dynamic `ImageResponse` cards render annual savings, current vs optimised monthly spend, and cache cleanly, with a generic fallback card if missing.
6. **Lead Capture & Email Delivery (`SaveAndShareSection.tsx` + `POST /api/leads`):** Shown only after results appear. Saves the lead row into `leads` BEFORE attempting transactional email via `fetch("https://api.resend.com/emails")`, always returning the `/r/[id]` link on screen regardless of email quota or delivery outcome.

## Why This Stack & Why the Server Recomputes

- **Next.js App Router + TypeScript:** Keeps server secrets (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) strictly server-side while hosting UI pages, API handlers, and `next/og` image generation in one repository.
- **Server-Side Report Recomputation:** Clients cannot craft a fake `"saved $1,000,000/yr"` `/r/[id]` URL or social preview image because `POST /api/reports` strips any client-provided `result` fields and recomputes every dollar directly from verified `MODEL_PRICING`.
- **Supabase Postgres with RLS On & Zero Public Policies:** Both `reports` and `leads` use RLS with no `anon`/`authenticated` policies; only server route handlers holding `SUPABASE_SERVICE_ROLE_KEY` can read or write, while `/r/[id]` queries `reports` exclusively.

## Abuse Protection, Latency Bounds, and Cap Behavior

### AI Intake (`POST /api/intake`)

- **Bounds:** `1,000` char input cap, `800` max output tokens, `temperature: 0`, `10,000ms` timeout, max `2` attempts (no retry on 4xx errors), missing `usageMetadata` fallback to `2,500` input / `800` output ceilings, and atomic `$0.0055` pre-reservation via `FOR UPDATE`.
- **Fail-closed responses:** `ai_disabled` (`503`), `missing_api_key` (`503`), `storage_unavailable` (`503`), `input_too_long` / `invalid_request` (`400`), `rate_limited` (`429` at `5/10m` or `20/UTC-day` per IP hash), `spend_cap_reached` (`503` at `$2.00/day` app cap under `$5.00/day` hard ceiling), `provider_timeout` (`504`), `intake_parse_failed` / `provider_error` (`502`). UI keeps the manual form usable on every error.

### Shareable Reports (`POST /api/reports`) & Lead Capture (`POST /api/leads`)

- **No third-party CAPTCHA overhead:** Uses layered server controls without Turnstile so Lighthouse Performance/Best Practices stay clean and zero external scripts block submission.
- **Payload & schema limits:** Byte-checked before `JSON.parse` (`32 KB` max for reports, `8 KB` max for leads); Zod max lengths on `email` (`254`), `company` (`100`), `role` (`80`), and max `12` workload lines.
- **Honeypot:** Hidden `companyWebsite` field (`tabindex="-1"`, `aria-hidden="true"`, `autoComplete="off"`). Non-empty submissions return generic HTTP `200` without touching database or Resend.
- **Rate limits (hashed only):** Reports limited to `15` / 10m and `60` / UTC day per hashed IP (`429`). Leads limited to `5` / 10m and `20` / UTC day per hashed IP plus `3` / UTC day per hashed email (`429`). Raw emails are never logged or stored in rate-limit tables.
- **Deduplication (`leads_report_email_unique`):** Submitting the same `(report_id, email)` twice returns `duplicate_skipped` without inserting a second row or resending email.
- **Global daily email cap (`50` per UTC day):** Atomically enforced via `reserve_daily_email_slot`. When hit (or if `RESEND_API_KEY` is missing or Resend returns an error), the lead row remains saved, failed attempts release the reserved slot via `release_daily_email_slot`, and the UI shows a clear status notice alongside the copyable `/r/[id]` link.

## Stored Data Inventory ("Is My Data Stored?")

Exact fields stored by Postgres migrations `20261220_intake_limits.sql` and `20261221_reports_and_leads.sql`:

- **`reports`:** Random 12-character `id`, `created_at`, validated `workload` (`WorkloadLine[]`), server-computed `result` (`WorkloadReport`), and `pricing_checked_on`. Contains **no** email, company, name, or IP data. Retained until manually deleted (`on delete cascade` to `leads`).
- **`leads`:** `id`, `report_id`, lowercase `email`, optional `company`, `role`, `spend_band`, `wants_call`, `price_alert_opt_in`, `email_sent`, `email_sent_at`, and `created_at`. Never queried on `/r/[id]` and never logged. Retained until manually deleted.
- **Abuse-protection counters (`intake_ip_windows`, `report_ip_windows`, `lead_rate_windows`, `intake_daily_spend`, `email_daily_quota`):** Store salted `SHA-256` hashes of IPs and email addresses (never raw IPs or raw emails), UTC bucket keys (`YYYY-MM-DD`), hit counters, and USD spend totals. No automatic TTL cleanup job is configured yet.
- **Browser `localStorage`:** Draft workload lines are saved locally under key `token-trim:workload-v1` only inside the user's own browser.

## Scaling to 10,000 Reports per Day

- At 10,000 AI intake calls/day on `gemini-3.5-flash-lite` (~1,000 input + ~350 output tokens each), daily LLM spend would be roughly `$11.75/day`; we would cache normalized description SHA-256 hashes in Redis before hitting Postgres/Gemini, offload write telemetry asynchronously, add scheduled retention cleanup for old rate-window buckets, and gate higher email/LLM quotas behind authenticated accounts.
