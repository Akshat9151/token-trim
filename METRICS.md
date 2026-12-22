# Metrics Plan (Draft)

TokenTrim is an episodic cost-audit and lead-generation tool that engineering teams run a few times per year during budget reviews or model launches, so Daily Active Users (DAU) is the wrong metric.

## North Star Metric

- **Weekly Qualified High-Savings Reports (`>=$1,000/month` savings + email captured):** Measures both genuine product value (verified deterministic savings large enough to justify switching) and commercial pipeline quality (an identified lead who saw the full report first).
- Target matches `GTM.md` and `UNIT_ECONOMICS.md`: **3+ qualified calls booked per 100 completed reports** (starting at `>=2` in Week 1).

## Three Input Metrics Driving the North Star

1. **Calculation Completion Rate:** Share of landing-page visitors who submit a manual preset, custom edit, or confirmed plain-English intake and view `CostResultsPanel` (Week-1 target: `>= 55%`).
2. **Post-Result Email Capture Rate:** Share of completed reports where the user submits `/api/leads` (`email` captured after seeing results; steady-state target: `15%`, matching `UNIT_ECONOMICS.md`).
3. **Shareable Report Viral Multiplier (`/r/[id]` Views per Report):** Number of unique visitor sessions opening a created `/r/[id]` public link (`>= 2.0` views per shared report confirms teammates and social link previews bring new visitors back to `/` via `"Run your own analysis"`).

## What to Instrument First

1. **Server-side funnel counters in Supabase (no invasive cookies needed):** Track anonymous timestamps for `report_created` (`POST /api/reports`), `lead_captured` with `savings_band` (`POST /api/leads`), `intake_mode` (`ai` vs `manual` fallback), and `public_report_viewed` + `"Run your own analysis"` CTA clicks (`?ref=report` query param).

## Threshold That Triggers a Change of Direction

- After **`100` completed reports** (30-day window): if **Post-Result Email Capture Rate drops below `5%`** OR **`0` of `15+` captured high-savings leads book a walkthrough**, pause top-of-funnel promotion and interview churned users (`CUSTOMER_CONVERSATIONS.md`) to test whether they distrust our `MODEL_TIERS.md` quality heuristics or want automated live API-key log import instead of manual input.
