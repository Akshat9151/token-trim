# Pricing Sources

All per-1M-token rates below are in USD, verified directly from official provider pricing documentation.

## OpenAI

- gpt-6.3-astra: input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Prompt caching (gpt-6.3-astra): write $10.00 (30m) / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Batch API (gpt-6.3-astra): input $4.00 / output $20.00 per 1M tokens (50% discount) — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- gpt-6.2-sol: input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Prompt caching (gpt-6.2-sol): write $2.50 (30m) / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Batch API (gpt-6.2-sol): input $1.00 / output $5.00 per 1M tokens (50% discount) — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Prompt caching (gpt-6-luna): write $0.125 (30m) / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Batch API (gpt-6-luna): input $0.05 / output $0.25 per 1M tokens (50% discount) — https://developers.openai.com/api/docs/pricing — checked 2026-12-18

Notes: OpenAI flagship rates above are Standard short-context tier (up to 272,000 input tokens). 12-hour cache write and >272K long-context rates are higher and not yet modeled in this build.

## Anthropic

- claude-fable-5-2: input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (claude-fable-5-2): write $10.00 (5m) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Batch API (claude-fable-5-2): input $4.00 / output $20.00 per 1M tokens (50% discount) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-opus-5-5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (claude-opus-5-5): write $5.00 (5m) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Batch API (claude-opus-5-5): input $2.00 / output $10.00 per 1M tokens (50% discount) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-sonnet-5-5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (claude-sonnet-5-5): write $2.50 (5m) / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Batch API (claude-sonnet-5-5): input $1.00 / output $5.00 per 1M tokens (50% discount) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (claude-haiku-5-5): write $0.125 (5m) / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Batch API (claude-haiku-5-5): input $0.05 / output $0.25 per 1M tokens (50% discount) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18

Notes: Claude Haiku 5.5 rates shown are for prompts up to 100,000 tokens; prompts over 100,000 tokens are $0.50 input / $2.50 output. Anthropic 1-hour cache writes are priced higher than the 5-minute writes listed above.

## Google

- gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (gemini-4-carbon): write N/A (implicit caching only) / read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch API (gemini-4-carbon): input $2.00 / output $10.00 per 1M tokens (50% discount) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- gemini-4-hydrogen: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (gemini-4-hydrogen): write N/A (implicit caching only) / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch API (gemini-4-hydrogen): input $0.75 / output $3.75 per 1M tokens (50% discount) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (gemini-3.5-flash-lite): read $0.03 per 1M tokens (+ $1.00 / 1M tokens per hour storage) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch API (gemini-3.5-flash-lite): input $0.15 / output $1.25 per 1M tokens (50% discount) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18

Notes: Gemini 4 Carbon and Gemini 4 Hydrogen support implicit caching only (no explicit cache write fee). Gemini 3.5 Flash-Lite lists a context cache read rate and hourly storage charge, with no separate per-token cache write surcharge.

## Mistral

- mistral-large-4: input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- Prompt caching (mistral-large-4): read $0.07 per 1M tokens (no separate write surcharge) — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- Batch API (mistral-large-4): input $0.35 / output $1.05 per 1M tokens (50% discount) — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-19
- mistral-5-flash: input $0.21 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- Prompt caching (mistral-5-flash): read $0.025 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- Batch API (mistral-5-flash): input $0.105 / output $0.30 per 1M tokens (50% discount) — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-19
- mistral-5-nano: input $0.105 / output $0.30 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- Prompt caching (mistral-5-nano): read $0.0125 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-19
- Batch API (mistral-5-nano): input $0.0525 / output $0.15 per 1M tokens (50% discount) — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-19

Notes: Standard global inference endpoints shown; regional EU inference adds 10% per Mistral's pricing page. On `https://docs.mistral.ai/inference/pricing`, `https://docs.mistral.ai/models/mistral-large-4-0`, and `https://mistral.ai/news/mistral-large-4/`, `mistral-large-4` is listed solely at $0.70 input / $2.10 output / $0.07 cached per 1M tokens with no separate promotional/strikethrough list rate (`publicPreview` status). Note that the "$0.5 /M in and $1.5 /M out" example on `https://mistral.ai/pricing/` corresponds to older Mistral Large 3 (`mistral-large-2512`), not Mistral Large 4.

## DeepSeek

- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens (peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Prompt caching (deepseek-v4-pro): automatic on-disk cache hit $0.044 per 1M tokens (no separate write surcharge) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- deepseek-flash: input $0.30 / output $1.20 per 1M tokens (peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Prompt caching (deepseek-flash): automatic on-disk cache hit $0.006 per 1M tokens (no separate write surcharge) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19

Notes: Footnote (1) on `https://api-docs.deepseek.com/quick_start/pricing` designates `deepseek-flash` (served by `DeepSeek-V4.1-Flash-1214`) as the canonical model ID and notes legacy name `deepseek-v4-flash` is retired and mapped onto `DeepSeek-V4.1-Flash-1214`. DeepSeek exposes two active API models (`deepseek-v4-pro` and `deepseek-flash`), so `deepseek-flash` covers the budget tier with no synthetic third tier added. Peak rates (01:00-04:00 and 06:00-10:00 UTC Mon-Fri excluding Chinese public holidays) are stored conservatively in `models.ts`; off-peak hours carry a 50% discount ($0.66/$1.98 for `deepseek-v4-pro`; $0.15/$0.60 for `deepseek-flash`). DeepSeek does not publish a 24-hour async batch API multiplier.

## Together AI (Hosted Open-Weight)

- meta-models/Muse-Spark-Open-816B-A42B: input $1.25 / output $4.25 per 1M tokens — https://docs.together.ai/docs/serverless-models — checked 2026-12-19
- Prompt caching (meta-models/Muse-Spark-Open-816B-A42B): cached input $0.15 per 1M tokens — https://docs.together.ai/docs/serverless-models — checked 2026-12-19
- meta-models/Muse-Glimmer-30B: input $0.35 / output $1.50 per 1M tokens — https://docs.together.ai/docs/serverless-models — checked 2026-12-19
- Prompt caching (meta-models/Muse-Glimmer-30B): cached input $0.04 per 1M tokens — https://docs.together.ai/docs/serverless-models — checked 2026-12-19
- Qwen/Qwen3.5-9B: input $0.17 / output $0.25 per 1M tokens — https://docs.together.ai/docs/serverless-models — checked 2026-12-19
- Prompt caching (Qwen/Qwen3.5-9B): not offered (listed as `-` in Together serverless catalog) — https://docs.together.ai/docs/serverless-models — checked 2026-12-19

Notes: Selected Groq self-serve Llama endpoints (`llama-3.3-70b-versatile` and `llama-3.1-8b-instant`) listed "Contact Sales" on `https://console.groq.com/docs/models` on 2026-12-19, so Together AI Serverless was chosen as the verified hosted open-weight provider with published per-1M rates across flagship, mid, and small open models. Together Batch API 50% discounts on `docs.together.ai/docs/batch-inference` currently list audio models rather than these chat models, so `batchDiscount` is omitted.

## Combining Batch Pricing and Prompt Caching

How providers treat batch + caching together, and how the engine models it conservatively:

- **OpenAI:** Batch + Prompt Caching stack. The official `Batch` pricing table on `https://developers.openai.com/api/docs/pricing` (checked `2026-12-19`) halves Standard cached input and cache write rates alongside input and output rates (for `gpt-6.3-astra`: $8.00 -> $4.00 input, $0.40 -> $0.20 cached input, $10.00 -> $5.00 30m write).
- **Anthropic:** Batch + Prompt Caching stack. Official docs state that prompt caching discounts and Message Batches 50% discounts stack (`https://platform.claude.com/docs/en/build-with-claude/batch-processing` and `https://platform.claude.com/docs/en/build-with-claude/prompt-caching`, checked `2026-12-19`).
- **Google (Gemini):** Batch + Context Caching stack on Gemini 4. Official docs confirm context caching is supported for batch requests and Gemini 4 applies full caching discounts across Standard and Batch tiers (`https://ai.google.dev/gemini-api/docs/batch-api` and `https://ai.google.dev/gemini-api/docs/caching`, checked `2026-12-19`).
- **Mistral:** No explicit stacking documented. `https://docs.mistral.ai/inference/batch-processing` documents a 50% async batch discount and `https://docs.mistral.ai/inference/conversations/advanced/prompt-caching` documents 10%-of-input cached reads separately without stating that cached prefix reads are discounted an extra 50% inside batch jobs (checked `2026-12-19`).

Engine conservation rule: To avoid over-promising across providers where stacking on cached tokens is undocumented, `optimizeWorkloadLine` applies `batchDiscount` only to non-prefix uncached input tokens (`1 - repeatedPrefixShare`) and output tokens, never discounting already-cached prefix tokens twice.
