# TokenTrim Demo Video Script (2.5 Minutes)

Keep the pacing brisk, stay on the deployed site (`https://token-trim-beta.vercel.app/`), and show real interactions in one continuous take or clean cuts.

## 0:00 - 0:25 — Problem & Product Intro
- **On screen:** Open `https://token-trim-beta.vercel.app/` in an incognito browser window showing the hero (`Cut your monthly LLM API bill without guessing.`) and the six-provider pricing scope.
- **Narration:** "Teams using frontier LLMs like GPT-6.3 Astra or Claude Fable often overpay 5x to 10x because every request goes to the same model without caching, batching, or routing. I built TokenTrim for Meterline so engineers and founders can benchmark six providers in plain English with zero login and see exact, reproducible savings."

## 0:25 - 0:55 — Plain-English AI Intake & Guardrails
- **On screen:** Click **Use example** (`40k support chats on GPT-4-class, long system prompt, nightly job tagging 200k tickets`), then click **Fill form with AI** (or show the manual fallback if AI intake is disabled, then walk into the **Support Bot + Nightly Tagger** preset).
- **Narration:** "You can describe your stack in plain English. Under the hood, an output-bounded Gemini 3.5 Flash-Lite call extracts structured JSON validated by Zod, flags any assumed numbers with an Inferred badge, and stops for review before calculating dollars—or falls back cleanly to the manual form when AI intake is off or capped."

## 0:55 - 1:35 — Deterministic Multi-Lever Cost Engine
- **On screen:** Scroll to **Cost & Savings Breakdown**, highlight **Current Monthly Spend**, **Optimised Monthly Spend**, **Potential Annual Savings**, the **Monthly Savings by Optimization Lever** bars, and expand **Per-Line Recommendations & Top 3 Model Options**.
- **Narration:** "Once confirmed, every calculation is 100% deterministic TypeScript—no AI touches math. TokenTrim applies four levers strictly in sequence on the post-downgrade baseline so savings never double-count: model downgrade, prefix prompt caching, async batch discounts strictly on uncached tokens, and task-aware easy-query routing, followed by Meterline's flat 20% committed capacity discount when eligible."

## 1:35 - 2:10 — Shareable Report URL, Dynamic OG Card, and Lead Capture
- **On screen:** Scroll to lead capture / share section, show email + optional company/role + under-`$50` price-drop opt-in vs over-`$1,000` Meterline CTA, click save/share, and open `/r/<id>` (and show `/r/<id>/opengraph-image` in a new tab).
- **Narration:** "When you create a shareable link, the client never sends dollar totals—the server recomputes everything from verified pricing, stores only the workload snapshot, and renders a public `/r/[id]` breakdown plus a dynamic 1200x630 Open Graph preview image with email and company completely stripped. Lead capture runs after results, saves the lead first, enforces hashed IP/email limits and a 50-per-day email cap, and emails the link via Resend."

## 2:10 - 2:30 — Engineering Discipline Close
- **On screen:** Briefly flash the GitHub repo root (`PRICING_SOURCES.md`, `ARCHITECTURE.md`, `TESTS.md`, and green GitHub Actions workflow).
- **Narration:** "Everything ships with strict TypeScript, 40 automated tests covering zero double-counting and abuse bounds, documented official pricing sources, and zero client-side secrets. Thank you for reviewing TokenTrim."
