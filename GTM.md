# Go-To-Market Plan (Draft)

## Exact Target User

- **Primary persona:** Founding Engineer, Tech Lead, or VP of Engineering at a Seed-to-Series-A B2B SaaS company (5 to 40 engineers) spending `$2,000` to `$15,000` per month across OpenAI, Anthropic, or Google Gemini APIs.
- **Why this segment:** Teams at this stage have already shipped LLM features using default frontier models (`gpt-6.3-astra`, `claude-opus-5-5`, or legacy equivalents) without prompt caching, batching, or tier routing, and they feel monthly margin squeeze without having time to audit every provider pricing table manually.

## Trigger Moment & Search Behavior

- **Trigger:** The founder or finance lead flags a sudden month-over-month AI inference spike after shipping a high-volume classification, summarization, or RAG feature.
- **Search queries:** `"reduce OpenAI API bill"`, `"Anthropic prompt caching calculator"`, `"LLM API pricing comparison OpenAI vs Gemini vs DeepSeek"`, and `"cheaper alternative to frontier LLM for classification"`.

## Verified Communities Where They Spend Time

- **Subreddits:** `r/LLMDevs`, `r/SaaS`, and `r/LocalLLaMA` (verified active engineering discussions on stateless context token bloat, prompt caching, and model routing costs).
- **AI Engineering Communities & Newsletters:** The **Latent Space** Discord and newsletter, **Ben's Bites**, and **TLDR AI**.
- **Developer Launch Boards:** **Hacker News** (`Show HN` threads focused on infrastructure and unit economics).

## First 100 Users in 30 Days ($0 Paid Budget)

1. **Launch `Show HN` teardown (Week 1):** Publish `"Show HN: TokenTrim — Deterministic LLM bill breakdown with zero double-counting"` pairing the live tool with our `PRICING_SOURCES.md` methodology and an open benchmark comparing two common SaaS pipelines.
2. **Helpful teardown replies in `r/LLMDevs`, `r/SaaS`, and `r/LocalLLaMA` (Weeks 1 to 4):** Reply twice weekly to real developers asking how to cut token bills by modeling their workload live and sharing an immutable `/r/[id]` link showing exact caching and batch savings (no generic promo spam).
3. **Shareable `/r/[id]` social previews (Weeks 1 to 4):** Every saved breakdown produces a clean `1200x630` Open Graph card displaying annual savings without PII, encouraging founders and engineering leads to post results in **Latent Space** Discord threads and team Slack channels.
4. **Pitch free benchmark snippets to newsletters (Weeks 2 to 3):** Submit a concise 3-bullet pricing dataset (comparing frontier vs mid/small tiers with batch+cache stacking verified) to **Ben's Bites** and **TLDR AI**.

## Distribution Channel Only Meterline Could Use

- **Built-in Overages & Gateway Audit Loop:** Meterline already sits in front of live API keys as a routing gateway and sells committed-use capacity. Adding a one-click `"Audit your non-Meterline API bill"` link inside Meterline's monthly billing summary emails and unoptimized-route alerts sends high-intent spenders straight into TokenTrim with pre-filled traffic volumes.

## Week-1 Target Numbers (Consistent with Unit Economics & Metrics)

- **35 to 45** completed workload reports in Week 1 (`100+` across 30 days)
- **>= 55%** calculation completion rate among landing visitors
- **>= 15%** report-to-email-save conversion (`5 to 7` leads in Week 1; `15` in Month 1)
- **>= 2** qualified high-savings (`>=$1,000/month`) walkthrough requests (`wants_call = true`)
