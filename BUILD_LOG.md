# Build Log

## Day 1 — 2026-12-18
**Hours worked:**
**Shipped today:** Scaffolded the TokenTrim Next.js TypeScript app with Tailwind CSS, ESLint, and Vitest; configured GitHub Actions CI on push to main; added the minimal landing page; defined core workload and pricing types; verified official OpenAI, Anthropic, and Google pricing in `src/lib/pricing/models.ts` and `PRICING_SOURCES.md`; implemented `calculateCurrentMonthlyCost` with 4 passing Vitest unit tests.
**Learned:** Official Dec 2026 pricing tiers vary by context length (OpenAI 272K short vs long context, Claude Haiku 5.5 100K cutoff) and caching model (explicit write fees vs Google implicit caching), so pricing schemas need optional cache fields and documented assumptions instead of guessing.
**Stuck on:** [Fill in your own words before pushing your personal edit]
**Tomorrow:** Verify pricing and add models for Mistral, DeepSeek, and a hosted open-weight provider (Llama on Groq/Together), build the persistent multi-line workload form, and start the plain-English AI intake endpoint with Zod validation and manual fallback.
