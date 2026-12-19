# Development Log

This repository tracks its chronological daily engineering notes, learnings, blockers, and next-day plans in [BUILD_LOG.md](./BUILD_LOG.md). Please read that file for day-by-day entries matching the assignment format.

Summary of shipped milestones from git history (18–19 Dec 2026):

- **Project scaffold and CI (`e2ad28c`, `10715c4`, `149d1f6`):** Set up Next.js App Router with strict TypeScript, Tailwind CSS, ESLint, Vitest, GitHub Actions CI on every push to `main`, and an initial landing page.
- **Six-provider pricing catalog (`c492535`, `4c33ff7`, `0cbab67`, `b3dd429`, `6430a09`):** Verified official December 2026 token, caching, and batch pricing across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Together AI in `src/lib/pricing/models.ts` and `PRICING_SOURCES.md`.
- **Model quality tiers (`3d040d8`):** Grouped models by tier across six task types with documented guardrails and public leaderboard/doc references in `MODEL_TIERS.md` and `src/lib/pricing/tiers.ts`.
- **Deterministic multi-lever engine and tests (`f6f5f4a`, `86d2449`, `01a971d`, `96886cd`):** Built baseline cost calculation and sequential optimization across downgrade, caching, batching, routing, and Meterline committed capacity, backed by 12 Vitest unit tests verifying additive savings and no double-counting.
- **Persistent workload calculator UI (`9dec6c6`):** Shipped the interactive multi-line workload editor with `localStorage` persistence, one-click presets, lever breakdown chart, and top-3 model comparison tables.
