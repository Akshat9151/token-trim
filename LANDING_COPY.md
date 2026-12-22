# Landing Copy (TokenTrim)

All text below is rendered verbatim on [src/app/page.tsx](./src/app/page.tsx).

## Hero Section

- **Hero headline (8 words, limit 10):**
  Cut your monthly LLM API bill without guessing.
- **Subheadline (19 words, limit 25):**
  Compare six providers, prompt caching, batch discounts, and smart routing from verified December 2026 pricing, with no login required.
- **Primary CTA copy:**
  Calculate your LLM savings

## Social Proof Block (Mocked / Example)

Label displayed on page: **Mocked / Example Impact Previews (created for product demonstration)**

1. **"We kept Opus on multi-step agent calls while moving ticket tagging off flagship — the breakdown showed every dollar separately."** — *Mocked Example: Head of Engineering, B2B Support SaaS*
2. **"Flagging inferred token estimates before running the numbers stopped our finance lead from questioning the audit."** — *Mocked Example: Staff AI Engineer, Legal Workflow Platform*

## Frequently Asked Questions (5 Questions)

### 1. Is my data stored?
Draft workload inputs stay only in your browser's `localStorage` (`token-trim:workload-v1`). Plain-English intake text (up to `1,000` characters) goes server-side to Google Gemini (`gemini-3.5-flash-lite`) only when `AI_INTAKE_ENABLED` is turned on and is not stored by TokenTrim. Creating a shareable `/r/[id]` link saves only your workload parameters, server-recomputed cost snapshot, and pricing check date in Supabase `reports` with no email or company fields. If you submit the email form, your email and optional company, role, and spend band are stored privately in `leads` with Row Level Security enabled, while rate-limit tables store only salted `SHA-256` hashes of IP addresses and emails.

### 2. How accurate is this?
Every input, output, cache, and batch rate comes from official provider documentation verified on `2026-12-18` and `2026-12-19` (`PRICING_SOURCES.md`). Heuristic assumptions are shown upfront (`MODEL_TIERS.md`): effective cache hit rates (`90%` at `>=500` requests/month, `60%` at `100` to `499`, `0%` under `100`), task-specific easy-query routing splits (`20%` to `70%`), OpenAI short-context (`<=272K` tokens) rates, DeepSeek peak-hour rates, and Anthropic 5-minute cache writes. Your live provider invoice will still vary with prompt length distribution and error retries.

### 3. Do I need an API key or login to use TokenTrim?
No login or API key is required. You can edit workloads, test model downgrades, inspect caching and batch savings, and create read-only `/r/[id]` share links without logging in. Email is only requested optionally after you see your results.

### 4. Does the AI intake calculate my costs?
No. When enabled, `POST /api/intake` uses `gemini-3.5-flash-lite` (`temperature: 0`, Zod schema validation) solely to convert plain-English descriptions into structured fields and flags guessed values as `"Inferred"`. Zero cost math runs until you review and confirm those fields, and all final dollar figures come strictly from pure deterministic TypeScript functions.

### 5. What happens when AI intake or email limits are hit?
`POST /api/intake` enforces a `1,000`-character input cap, hashed-IP quotas (`5` per 10 minutes, `20` per day), and a `$2.00/day` app spend cap; if capped or turned off, the manual calculator continues working in full. `POST /api/leads` enforces a honeypot, hashed IP/email limits, and a `50` emails per UTC day global cap; if the email cap is reached or delivery fails, your report still saves and the `/r/[id]` link stays visible on screen.
