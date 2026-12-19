"use client";

import {
  PROVIDER_LABELS,
  type WorkloadReport,
} from "@/lib/types";

interface CostResultsPanelProps {
  report: WorkloadReport;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export function CostResultsPanel({ report }: CostResultsPanelProps) {
  const leverRows = [
    {
      name: "Model downgrade",
      value: report.leverTotals.downgradeSavings,
      barClass: "bg-emerald-600",
    },
    {
      name: "Prompt caching",
      value: report.leverTotals.cachingSavings,
      barClass: "bg-teal-600",
    },
    {
      name: "Batch pricing",
      value: report.leverTotals.batchSavings,
      barClass: "bg-sky-600",
    },
    {
      name: "Smart easy-query routing",
      value: report.leverTotals.routingSavings,
      barClass: "bg-amber-600",
    },
    {
      name: "Meterline committed capacity (20%)",
      value: report.leverTotals.meterlineAdditionalSavings,
      barClass: "bg-zinc-900",
    },
  ];

  const maxLeverValue = Math.max(
    1,
    ...leverRows.map((row) => row.value),
  );

  const percentSaved =
    report.currentMonthlyTotal > 0
      ? Math.round((report.monthlySavings / report.currentMonthlyTotal) * 100)
      : 0;

  return (
    <section aria-labelledby="results-heading" className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="results-heading"
          className="text-xl font-semibold tracking-tight text-zinc-950"
        >
          Cost &amp; Savings Breakdown
        </h2>
        <p className="text-xs text-zinc-600">
          Levers apply sequentially on post-downgrade spend with zero double-counting.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Current Monthly Spend
          </p>
          <p className="mt-2 text-3xl font-semibold text-zinc-950 tabular-nums">
            {formatUsd(report.currentMonthlyTotal)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            At published unoptimized rates
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Optimised Monthly Spend
          </p>
          <p className="mt-2 text-3xl font-semibold text-emerald-700 tabular-nums">
            {formatUsd(report.optimisedMonthlyTotal)}
          </p>
          <p className="mt-1 text-xs text-zinc-600 tabular-nums">
            {percentSaved}% lower before Meterline committed capacity
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-800">
            Potential Annual Savings
          </p>
          <p className="mt-2 text-3xl font-semibold text-emerald-900 tabular-nums">
            {formatUsd(report.annualSavings)}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-800 tabular-nums">
            {formatUsd(report.monthlySavings)}/mo saved on standard pricing
          </p>
        </div>
      </div>

      {report.savingsBand === "high_meterline" && (
        <div className="rounded-xl border border-zinc-900 bg-zinc-950 p-5 text-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                High-Savings Opportunity (Over $1,000/mo)
              </p>
              <h3 className="mt-1 text-lg font-semibold">
                Save another {formatUsd(report.leverTotals.meterlineAdditionalSavings)}/mo with Meterline Committed Capacity
              </h3>
              <p className="mt-1 text-sm text-zinc-300">
                Applying Meterline&apos;s flat 20% committed discount on top of your optimised stack reduces monthly spend to{" "}
                <strong className="text-white tabular-nums">
                  {formatUsd(report.meterlineMonthlyTotal)}
                </strong>{" "}
                ({formatUsd(report.annualSavingsWithMeterline)} total annual savings).
              </p>
            </div>
            <span className="inline-flex rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950">
              Meterline 20% Capacity Eligible
            </span>
          </div>
        </div>
      )}

      {report.savingsBand === "low_already_efficient" && (
        <div className="rounded-xl border border-zinc-300 bg-zinc-100 p-4 text-sm text-zinc-800">
          <strong>Already efficient:</strong> Your estimated monthly savings are
          under $50/month. We do not inflate savings on already-lean setups—keep
          monitoring provider price drops over time.
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-zinc-950">
          Monthly Savings by Optimization Lever
        </h3>
        <div className="mt-4 space-y-3" role="img" aria-label="Horizontal bar chart showing monthly savings across optimization levers">
          {leverRows.map((row) => {
            const widthPct = Math.round((row.value / maxLeverValue) * 100);
            return (
              <div key={row.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-800">{row.name}</span>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                    {formatUsd(row.value)}/mo
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className={`h-full rounded-full ${row.barClass}`}
                    style={{ width: `${Math.max(row.value > 0 ? 3 : 0, widthPct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <table className="sr-only">
          <caption>Monthly savings breakdown by lever</caption>
          <thead>
            <tr>
              <th scope="col">Lever</th>
              <th scope="col">Monthly Savings</th>
            </tr>
          </thead>
          <tbody>
            {leverRows.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                <td>{formatUsd(row.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-semibold text-zinc-950">
          Per-Line Recommendations &amp; Top 3 Model Options
        </h3>
        {report.lines.map((item) => (
          <article
            key={item.line.id}
            className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <h4 className="text-base font-semibold text-zinc-950">
                  {item.line.label || "Untitled workload"}
                </h4>
                <p className="mt-1 text-sm text-zinc-700">
                  <span className="font-medium">
                    {item.currentModel.displayName}
                  </span>{" "}
                  ({formatUsd(item.baselineCost.totalMonthlyCost)}/mo) &rarr;{" "}
                  <span className="font-semibold text-emerald-700">
                    {item.recommendedModel.displayName}
                  </span>{" "}
                  ({formatUsd(item.optimisedMonthlyCost)}/mo)
                </p>
                <p className="mt-1 text-xs text-zinc-600">{item.reason}</p>
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-right">
                <p className="text-xs font-medium text-emerald-800">
                  Line savings
                </p>
                <p className="text-lg font-semibold text-emerald-900 tabular-nums">
                  {formatUsd(item.levers.totalOptimizationSavings)}/mo
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-700">
              <strong className="text-zinc-900">Routing assumption:</strong>{" "}
              {item.routingRationale}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                <caption className="pb-2 text-left text-xs font-semibold text-zinc-700">
                  Top 3 eligible model options for this line
                </caption>
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Model
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Provider
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Tier
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Est. cost/mo
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Trade-off
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {item.topOptions.map((option) => (
                    <tr key={`${option.provider}-${option.modelId}`}>
                      <td className="py-2 pr-3 font-medium text-zinc-900">
                        {option.displayName}
                      </td>
                      <td className="py-2 pr-3 text-zinc-600">
                        {PROVIDER_LABELS[option.provider]}
                      </td>
                      <td className="py-2 pr-3 uppercase text-zinc-600">
                        {option.tier}
                      </td>
                      <td className="py-2 pr-3 font-mono font-semibold text-zinc-900 tabular-nums">
                        {formatUsd(option.estimatedMonthlyCost)}
                      </td>
                      <td className="py-2 text-zinc-600">{option.tradeOff}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
