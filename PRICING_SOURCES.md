# Pricing Sources

All per-1M-token rates below are in USD, verified directly from official provider pricing documentation on `2026-12-18`.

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

Notes: OpenAI flagship rates above are Standard short-context tier (up to 272,000 input tokens). 12-hour cache write and >272K long-context rates are higher and not yet modeled on Day 1.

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

Notes: Gemini 4 Carbon and Gemini 4 Hydrogen support implicit caching only (no explicit cache write fee). Gemini 3.5 Flash-Lite lists a context cache read rate and hourly storage charge, with no separate per-token cache write surcharge. Providers 4-6 (Mistral, DeepSeek, hosted Llama) will be verified and added in Day 2.
