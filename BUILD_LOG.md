# Build Log

## Day 1 — 2026-12-18
**Hours worked:**
**Shipped today:** Scaffolded the TokenTrim Next.js TypeScript app with Tailwind CSS, ESLint, and Vitest; configured GitHub Actions CI on push to main; added the minimal landing page; defined core workload and pricing types; verified official OpenAI, Anthropic, and Google pricing in `src/lib/pricing/models.ts` and `PRICING_SOURCES.md`; implemented `calculateCurrentMonthlyCost` with 4 passing Vitest unit tests.
**Learned:** Official Dec 2026 pricing tiers vary by context length (OpenAI 272K short vs long context, Claude Haiku 5.5 100K cutoff) and caching model (explicit write fees vs Google implicit caching), so pricing schemas need optional cache fields and documented assumptions instead of guessing.
**Stuck on:** [Fill in your own words before pushing your personal edit]
**Tomorrow:** Verify pricing and add models for Mistral, DeepSeek, and a hosted open-weight provider (Llama on Groq/Together), build the persistent multi-line workload form, and start the plain-English AI intake endpoint with Zod validation and manual fallback.

## Day 2 — 2026-12-19
**Hours worked:**
**Shipped today:** Verified official December 2026 pricing for Mistral, DeepSeek, and Together AI Serverless open-weight models in `src/lib/pricing/models.ts` and `PRICING_SOURCES.md`; created `MODEL_TIERS.md` and `src/lib/pricing/tiers.ts` with source-backed task eligibility and easy-request routing splits; built the sequential deterministic multi-lever engine in `src/lib/engine/optimizeWorkload.ts` (model downgrade, prompt caching, batch pricing, routing, and Meterline 20% committed discount) with 8 new Vitest unit tests verifying zero double-counting; built the persistent multi-line workload calculator and cost breakdown dashboard in `src/app/page.tsx` with `localStorage` persistence, top-3 model comparison tables, and an accessible lever savings chart.
**Learned:** Groq lists self-serve rates for Qwen/GPT-OSS while keeping Llama 3.3 70B / 3.1 8B behind "Contact Sales", whereas Together AI Serverless publishes transparent per-1M rates across open-weight sizes; additionally, applying caching and batching sequentially strictly against the post-downgrade target model (and excluding cached prefix tokens from batch discounting) guarantees savings never double-count.
**Stuck on:** [Fill in your own words before pushing your personal edit]
**Tomorrow:** Implement the Plain-English intake AI endpoint (`/api/intake`) with Zod schema validation, review-before-calculate workflow, manual fallback when AI fails or is off, IP rate limiting and hard daily spend cap, and document prompts in `PROMPTS.md`.

## Day 3 — 2026-12-20
**Hours worked:**
**Shipped today:** Built Zod intake schema and fence-stripping parser (`src/lib/intake/schema.ts`), prompt-injection-hardened Gemini prompt (`src/lib/intake/prompt.ts`), atomic Supabase Postgres rate-limit and `$2.00/day` spend-cap RPC migration (`supabase/migrations/20261220_intake_limits.sql` + `src/lib/intake/budgetStore.ts`), server-side `POST /api/intake` handler (`src/app/api/intake/route.ts` + `src/lib/intake/geminiClient.ts`), editable UI review screen withholding cost math until explicit confirmation (`src/components/PlainEnglishIntake.tsx`), 16 new schema and mocked route tests (`28` total), `.env.example`, `TESTS.md`, `ARCHITECTURE.md`, and `PROMPTS.md`.
**Learned:** Reserving worst-case token spend atomically in Supabase Postgres (`FOR UPDATE` row lock) before calling Gemini and reconciling exact usage tokens afterwards prevents concurrent bursts from overshooting the daily cap on stateless serverless functions; mapping legacy model names such as `GPT-4-class` to `modelId: null` keeps intake usable instead of failing whole payloads.
**Stuck on:** [Fill in your own words before pushing your personal edit]
**Tomorrow:** Configure live `GEMINI_API_KEY` and Supabase project env vars, execute the 7 real prompt evaluations in `PROMPTS.md`, build lead capture and transactional email (`Resend`), and add public shareable report URLs with dynamic Open Graph images.
