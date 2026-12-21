import type { WorkloadReport } from "@/lib/types";

export const DEFAULT_EMAIL_FROM = "TokenTrim <reports@khetitak.in>";
export const DEFAULT_SITE_URL = "https://token-trim-beta.vercel.app";
const EMAIL_TIMEOUT_MS = 8_000;

export interface SendLeadEmailParams {
  to: string;
  reportId: string;
  report: WorkloadReport;
  wantsCall: boolean;
  priceAlertOptIn: boolean;
  apiKey: string;
  fromAddress?: string;
  siteUrl?: string;
  fetchImpl?: typeof fetch;
}

export type SendLeadEmailResult =
  | { ok: true }
  | { ok: false; reason: string };

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export function resolveSiteOrigin(rawSiteUrl?: string): string {
  const candidate = rawSiteUrl?.trim();
  if (candidate) {
    try {
      return new URL(candidate).origin;
    } catch {
      // Fall back to deployed Vercel URL if SITE_URL is invalid.
    }
  }
  return DEFAULT_SITE_URL;
}

export function buildReportEmailContent(params: {
  reportId: string;
  report: WorkloadReport;
  wantsCall: boolean;
  priceAlertOptIn: boolean;
  siteOrigin: string;
}): { subject: string; text: string } {
  const reportUrl = `${params.siteOrigin}/r/${params.reportId}`;
  const current = formatUsd(params.report.currentMonthlyTotal);
  const optimised = formatUsd(params.report.optimisedMonthlyTotal);
  const annualSavings = formatUsd(params.report.annualSavings);
  const monthlySavings = formatUsd(params.report.monthlySavings);

  const lines: string[] = [
    "Your TokenTrim LLM cost report is ready.",
    "",
    `Current monthly spend: ${current}/mo`,
    `Optimised monthly spend: ${optimised}/mo`,
    `Estimated savings: ${monthlySavings}/mo (${annualSavings}/yr)`,
    "",
    `View or share your report: ${reportUrl}`,
  ];

  if (params.wantsCall) {
    lines.push(
      "",
      "Meterline walkthrough requested: We recorded your request to review committed-capacity savings.",
    );
  }
  if (params.priceAlertOptIn) {
    lines.push(
      "",
      "Price-drop alerts: You are opted in for future pricing changes affecting your stack.",
    );
  }

  lines.push(
    "",
    "This report URL excludes your email address and company name.",
  );

  return {
    subject: `Your TokenTrim LLM Cost Report (${annualSavings}/yr potential savings)`,
    text: lines.join("\n"),
  };
}

export async function sendLeadReportEmail(
  params: SendLeadEmailParams,
): Promise<SendLeadEmailResult> {
  const siteOrigin = resolveSiteOrigin(params.siteUrl);
  const from = params.fromAddress?.trim() || DEFAULT_EMAIL_FROM;
  const content = buildReportEmailContent({
    reportId: params.reportId,
    report: params.report,
    wantsCall: params.wantsCall,
    priceAlertOptIn: params.priceAlertOptIn,
    siteOrigin,
  });

  const doFetch = params.fetchImpl ?? fetch;

  try {
    const response = await doFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: content.subject,
        text: content.text,
      }),
      signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: `Resend API returned HTTP ${response.status}.`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Network or timeout error calling Resend API.",
    };
  }
}
