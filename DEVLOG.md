# Development Log

This repository tracks its chronological daily engineering notes, learnings, assumptions, blockers, and next-day plans in [BUILD_LOG.md](./BUILD_LOG.md). Please read that file for day-by-day entries matching the assignment format.

Summary of shipped milestones from git history (18–23 Dec 2026):

- **Project scaffold and CI (`e2ad28c`, `10715c4`, `149d1f6`):** Set up Next.js App Router with strict TypeScript, Tailwind CSS, ESLint, Vitest, GitHub Actions CI on push to `main`, and deployed early to Vercel (`https://token-trim-beta.vercel.app/`).
- **Six-provider pricing and tier catalog (`4c33ff7`, `b3dd429`, `3d040d8`, `6430a09`):** Verified December 2026 input/output, prompt-caching, and batch rates across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Together AI in `src/lib/pricing/models.ts`, `PRICING_SOURCES.md`, and `MODEL_TIERS.md` (re-verified on `2026-12-23`).
- **Deterministic multi-lever cost engine (`f6f5f4a`, `01a971d`, `96886cd`, `9dec6c6`):** Built baseline spend math and sequential optimization across downgrade, caching, batching, routing, and Meterline committed capacity with `localStorage` persistence and 12 unit tests proving zero double-counting.
- **Plain-English AI intake and spend caps (`c0d6149`, `fc79b79`, `dd8775f`, `66a4ddb`):** Added delimited Gemini extraction (`gemini-3.5-flash-lite`), Zod schema validation, editable `"Inferred"` review before calculation, hashed-IP rate limits, atomic `$2.00/day` Supabase spend cap, and 16 mocked tests.
- **Shareable reports, OG images, lead capture, and Day 5–6 release readiness (`9bbc896`, `10cb1a3`, `39d78d6`, `59caf00`, `ad0bea6`, `8715c85`):** Built server-recomputed `/r/[id]` reports, dynamic `next/og` PNG cards, capped lead email delivery via Resend, mobile Lighthouse and real-404 fixes, GTM/economics/metrics docs, production screenshots, `docs/demo_script.md`, and Day 6 security/compliance freeze checks.
