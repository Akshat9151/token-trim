import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

// Dynamic report routes must resolve notFound() before headers flush for proper 404 status.
export const instant = false;
import { CostResultsPanel } from "@/components/CostResultsPanel";
import { ShareLinkActions } from "@/components/ShareLinkActions";
import { isValidReportId } from "@/lib/reports/reportId";
import { createSupabaseReportStore } from "@/lib/reports/reportStore";
import {
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/types";

interface ReportPageProps {
  params: Promise<{ id: string }>;
}

function getSiteOrigin(): URL {
  const raw = process.env.SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // Fall back cleanly if SITE_URL is malformed.
    }
  }
  return new URL("https://token-trim-beta.vercel.app");
}

function formatUsdShort(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

async function loadPublicReport(id: string) {
  if (!isValidReportId(id)) {
    return null;
  }
  const store = createSupabaseReportStore();
  if (!store) {
    return null;
  }
  return store.getReportById(id);
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const reportView = await loadPublicReport(id);
  const siteOrigin = getSiteOrigin();
  const imageUrl = new URL(`/r/${id}/opengraph-image`, siteOrigin).toString();
  const pageUrl = new URL(`/r/${id}`, siteOrigin).toString();

  if (!reportView) {
    return {
      metadataBase: siteOrigin,
      title: "Report Not Found | TokenTrim",
      description:
        "Calculate your monthly LLM API costs and savings across six providers.",
      robots: { index: false, follow: false },
    };
  }

  const annualSavings = formatUsdShort(reportView.result.annualSavings);
  const monthlySavings = formatUsdShort(reportView.result.monthlySavings);
  const currentMonthly = formatUsdShort(reportView.result.currentMonthlyTotal);
  const optimisedMonthly = formatUsdShort(
    reportView.result.optimisedMonthlyTotal,
  );
  const title = `Save ${annualSavings}/yr on LLM APIs | TokenTrim Report`;
  const description = `Current spend ${currentMonthly}/mo vs optimised ${optimisedMonthly}/mo (${monthlySavings}/mo saved across ${reportView.workload.length} workload line${reportView.workload.length === 1 ? "" : "s"}).`;

  return {
    metadataBase: siteOrigin,
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      url: pageUrl,
      siteName: "TokenTrim",
      type: "article",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: `TokenTrim cost optimization summary showing ${annualSavings} potential annual savings`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function PublicReportPage({ params }: ReportPageProps) {
  await connection();
  const { id } = await params;
  const reportView = await loadPublicReport(id);

  if (!reportView) {
    notFound();
  }

  const totalRequests = reportView.workload.reduce(
    (sum, line) => sum + line.requestsPerMonth,
    0,
  );

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              TokenTrim Public Report
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
              LLM API Cost Snapshot
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Read-only snapshot created on{" "}
              <time dateTime={reportView.createdAt}>
                {reportView.createdAt.slice(0, 10)}
              </time>{" "}
              using verified catalog rates checked{" "}
              <span className="font-medium text-zinc-800">
                {reportView.pricingCheckedOn}
              </span>
              .
            </p>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Run your own analysis
            </Link>
            <ShareLinkActions reportPath={`/r/${reportView.id}`} />
          </div>
        </header>

        <section
          aria-labelledby="public-workload-heading"
          className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="public-workload-heading"
              className="text-base font-semibold text-zinc-950"
            >
              Analyzed Workload ({reportView.workload.length} line
              {reportView.workload.length === 1 ? "" : "s"})
            </h2>
            <p className="text-xs text-zinc-600 tabular-nums">
              {totalRequests.toLocaleString("en-US")} total requests/month
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <caption className="sr-only">
                Submitted workload parameters for this public report
              </caption>
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Workload
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Current Model
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Volume / mo
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Avg Tokens (in / out)
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Task
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Quality
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {reportView.workload.map((line) => (
                  <tr key={line.id}>
                    <td className="py-2.5 pr-3 font-medium text-zinc-900">
                      {line.label}
                    </td>
                    <td className="py-2.5 pr-3 text-zinc-700">
                      {PROVIDER_LABELS[line.provider]} / {line.modelId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-zinc-900 tabular-nums">
                      {line.requestsPerMonth.toLocaleString("en-US")}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-zinc-700 tabular-nums">
                      {line.avgInputTokens.toLocaleString("en-US")} /{" "}
                      {line.avgOutputTokens.toLocaleString("en-US")}
                    </td>
                    <td className="py-2.5 pr-3 text-zinc-700">
                      {TASK_TYPE_LABELS[line.taskType]}
                    </td>
                    <td className="py-2.5 text-zinc-700">
                      {QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <CostResultsPanel report={reportView.result} />

        <section
          aria-labelledby="public-cta-heading"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <h2
                id="public-cta-heading"
                className="text-lg font-semibold text-emerald-950"
              >
                Want to benchmark your own LLM API stack?
              </h2>
              <p className="mt-1 text-sm text-emerald-900">
                Enter your models, monthly traffic, or plain-English workload
                description to get your own shareable cost breakdown with no
                login required.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Run your own analysis
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
