# Unit Economics Model (Draft)

Every numeric assumption below is explicitly labeled `[Assumption]`. Funnel rates match `GTM.md` and `METRICS.md`.

## Value of One Converted Customer (LTV)

- **Baseline workload `[Assumption]`:** A qualified Seed-to-Series-A startup enters TokenTrim spending `$4,000/month` unoptimized.
- **Post-optimization spend `[Assumption]`:** Applying model downgrades, caching, batching, and routing reduces spend to `$2,000/month`. Applying Meterline's flat `20%` committed-capacity discount lowers the customer's committed bill to **`$1,600/month` (`$19,200/year` ACV)**.
- **Gross margin `[Assumption]`:** After wholesale capacity procurement and routing gateway compute, Meterline earns a **`25%` net gross margin**, generating **`$4,800/year`** (`$400/month`) in gross profit per account.
- **Retention `[Assumption]`:** Average customer retention is **`18` months (`1.5` years)** (`~5.5%` annual / `~10%` 18-month logo churn).
- **LTV arithmetic:** `$400/month * 18 months = $7,200` gross profit per paying customer.

## Customer Acquisition Cost (CAC) by GTM Channel

1. **Zero-budget organic GTM (`Show HN`, `r/LLMDevs`, `r/SaaS`, `Latent Space` Discord) `[Assumption]`:**
   - Paid ad spend is `$0`. Founder engineering/writing time (`20 hours/month * $75/hour = $1,500/month`) plus Gemini intake, Supabase, and Resend hosting (`~$15/month`) totals **`$1,515/month`**.
   - At `100` completed reports/month (`$15.15/report`), `15%` email capture (`15` leads), `20%` call booking (`3` qualified calls), and `33.3%` close rate (`1` paying customer/month), **Organic CAC = `$1,515`**.
2. **Meterline-owned gateway overage emails `[Assumption]`:**
   - Incremental cost is **`~$150/month`** in engineering upkeep; converting `1` existing gateway user per month yields **Owned-Channel CAC = `~$150`**.
3. **Optional paid newsletter sponsorship test (post-Day 30) `[Assumption]`:**
   - A `$2,500` placement driving `250` reports, `38` email saves (`15%`), `7` calls (`~20%`), and `2` paying customers yields **Paid CAC = `$1,250`**.

## Required Conversion Rates to Stay Profitable

- Target healthy SaaS unit economics at **`3:1` LTV:CAC** (`$7,200 / 3 = $2,400` max allowable CAC).
- Break-even report-to-customer math at `$15.15/report` organic cost:
  - Minimum end-to-end conversion required for `3:1` LTV:CAC = `$15.15 / $2,400 = 0.63%`.
  - **Expected funnel rates `[Assumption]`:** `100` completed reports to `15` email saves (`15%`) to `3` booked calls (`20%` of saves; `3%` of reports) to `1` paying customer (`33.3%` close rate) = **`1.0%` end-to-end** (`4.75x` LTV:CAC, `<4 month` CAC payback).

## Path to $1M ARR in 18 Months

- Required net active accounts at `$19,200` ACV: `$1,000,000 / $19,200 = 52.1`, rounded to **`53` net paying customers** (`59` gross wins over 18 months assuming `10%` cumulative churn `[Assumption]`).
- At `1.0%` report-to-customer conversion, Meterline needs **`5,900` completed TokenTrim reports across 18 months** (~`328` completed reports/month average: `100/month` in Months 1–3, scaling to `450+/month` in Months 10–18 via `/r/[id]` share loops, Meterline gateway alerts, and targeted newsletter runs).
- **What must hold true `[Assumption]`:** Average qualified buyer ACV stays near `$19,200`, at least `15%` of visitors save reports by email, and at least `1 in 3` booked high-savings calls (`>=$1,000/month`) converts to committed capacity.
