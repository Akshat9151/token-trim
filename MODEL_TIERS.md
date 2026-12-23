# Model Quality Tiers

TokenTrim groups models into three operational quality tiers (`flagship`, `mid`, `smallest`) across six providers so recommendations stay deterministic, explainable, and tied to task requirements.

## Quality Tier Definitions

| Tier | Models | Intended Workload Role |
|---|---|---|
| `flagship` | `gpt-6.3-astra`, `claude-fable-5-2`, `claude-opus-5-5`, `gemini-4-carbon`, `mistral-large-4`, `deepseek-v4-pro`, `meta-models/Muse-Spark-Open-816B-A42B` | High-stakes reasoning, complex code architecture, strict frontier quality constraints |
| `mid` | `gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-4-hydrogen`, `mistral-5-flash`, `meta-models/Muse-Glimmer-30B` | Everyday chat, multi-step RAG synthesis, standard code generation, reliable structured outputs |
| `smallest` | `gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `mistral-5-nano`, `deepseek-flash`, `Qwen/Qwen3.5-9B` | Classification, entity extraction, short summarisation, FAQ triage, routed simple sub-tasks |

## Quality Requirement Mapping by Task Type

| Task Type | Must Stay Frontier | Good Enough Is Fine | Cheapest That Works | Assumed Easy-Request Routing Split |
|---|---|---|---|---|
| `classification_extraction` | `flagship` | `mid`, `flagship` | `smallest`, `mid`, `flagship` | 70% to `smallest` when primary is `mid`/`flagship` |
| `summarisation` | `flagship` | `mid`, `flagship` | `smallest`, `mid`, `flagship` | 60% to `smallest` when primary is `mid`/`flagship` |
| `chat` | `flagship` | `mid`, `flagship` | `smallest`, `mid`, `flagship` | 50% to `smallest` when primary is `mid`/`flagship` |
| `rag_qa` | `flagship` | `mid`, `flagship` | `smallest`, `mid`, `flagship` | 40% to `smallest` when primary is `mid`/`flagship` |
| `code_generation` | `flagship` | `mid`, `flagship` | `smallest`, `mid`, `flagship` | 25% to `smallest` when primary is `mid`/`flagship` |
| `agentic_multi_step` | `flagship` | `mid`, `flagship` | `mid`, `flagship` (safeguard) | 20% to `smallest` for formatting/status steps |

Routing is automatically set to `0%` whenever `qualityRequirement` is `must_stay_frontier` or the recommended primary model is already in the `smallest` tier.

## Public Sources and Judgment Calls

1. **OpenAI (`gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6-luna`)** — Provider model positioning and pricing tiers from OpenAI API pricing docs: https://developers.openai.com/api/docs/pricing (checked `2026-12-23`). Judgment call: `gpt-6.2-sol` is placed in `mid` as the workhorse model between flagship `gpt-6.3-astra` and high-throughput `gpt-6-luna`.
2. **Anthropic (`claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`)** — Official Claude tiering documentation (flagship Fable/Opus, balanced Sonnet, fast Haiku): https://platform.claude.com/docs/en/about-claude/pricing (checked `2026-12-23`). Judgment call: Both `claude-fable-5-2` ($8/$40) and `claude-opus-5-5` ($4/$20) are placed in `flagship` so "must stay frontier" users can still see savings from moving Fable to Opus.
3. **Google (`gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-3.5-flash-lite`)** — Gemini API official model tiers and pricing: https://ai.google.dev/gemini-api/docs/pricing (checked `2026-12-23`). Judgment call: `gemini-4-hydrogen` maps cleanly to `mid`, while `gemini-3.5-flash-lite` covers high-volume `smallest` workloads.
4. **Mistral (`mistral-large-4`, `mistral-5-flash`, `mistral-5-nano`)** — Official Mistral docs designate Mistral Large 4 for flagship frontier reasoning/coding (`https://docs.mistral.ai/inference/pricing`), while Mistral 5 Nano is documented as an open-weight 95B (6.7B active) MoE model for latency- and cost-sensitive reasoning (`https://docs.mistral.ai/models/mistral-5-nano`, checked `2026-12-23`). Judgment call: `mistral-5-flash` is mapped to `mid` and `mistral-5-nano` to `smallest` based on Mistral's December 2026 generalist pricing table (`$0.21/$0.60` vs `$0.105/$0.30`).
5. **DeepSeek (`deepseek-v4-pro`, `deepseek-flash`)** — DeepSeek API Docs list `deepseek-v4-pro` as the primary high-capability model and `deepseek-flash` (DeepSeek-V4.1-Flash-1214) as the high-concurrency, low-cost model (`https://api-docs.deepseek.com/quick_start/pricing`, checked `2026-12-23`). Judgment call: DeepSeek publishes only two active API models; `deepseek-flash` is placed in `smallest` rather than inventing a non-existent third tier.
6. **Together AI Hosted Open-Weight (`Muse-Spark-Open-816B-A42B`, `Muse-Glimmer-30B`, `Qwen3.5-9B`)** — Together Serverless model catalog lists parameter counts and pricing (`https://docs.together.ai/docs/serverless-models`, checked `2026-12-23`). Judgment call: Models are tiered strictly by parameter scale and published pricing (`816B` MoE mapped to `flagship`, `30B` to `mid`, `9B` to `smallest`). Cross-provider relative quality comparisons also reference public community leaderboards: LMArena (`https://lmarena.ai`; returned HTTP `403` to automated non-browser `curl` on `2026-12-23`) and SWE-bench (`https://www.swebench.com`, HTTP `200`).

## Deliberate Guardrails Where Judgment Was Required

- **Agentic Multi-Step Floor:** Even when users select `"cheapest_that_works"` for `agentic_multi_step`, primary model recommendations exclude the `smallest` tier (`TASK_ALLOWED_TIERS_OVERRIDE`) because chained tool-calling failures in tiny models frequently create retry loops that wipe out nominal token savings.
- **Task-Level Routing Percentages:** The easy-request routing splits (`70%` classification/extraction, `60%` summarisation, `50%` chat, `40%` RAG Q&A, `25%` code generation, `20%` agentic steps in `EASY_ROUTING_SPLIT_BY_TASK`) are engineering heuristics documented in `src/lib/pricing/tiers.ts` (`ROUTING_RATIONALE_BY_TASK`) rather than vendor-published benchmarks.
- **Cross-Provider Pricing Spread:** Because newer frontier-class releases like `mistral-large-4` ($0.70/$2.10) cost less per token than some older or mid-tier closed models, pure cost minimization often picks `mistral-large-4` inside `flagship`. Real-world migrations should still run an eval suite (`Bonus: Live spot-check`) before switching providers.
