import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { isValidReportId } from "@/lib/reports/reportId";
import { createSupabaseReportStore } from "@/lib/reports/reportStore";

export const alt = "TokenTrim LLM API Cost Savings Summary";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

function formatUsdCompact(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

interface ImageRouteProps {
  params: Promise<{ id: string }>;
}

export default async function ReportOpenGraphImage({
  params,
}: ImageRouteProps) {
  await connection();
  const { id } = await params;

  const store = isValidReportId(id) ? createSupabaseReportStore() : null;
  const reportView = store ? await store.getReportById(id) : null;

  if (!reportView) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#09090b",
            color: "#fafafa",
            padding: "64px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                backgroundColor: "#10b981",
                color: "#09090b",
                fontSize: "24px",
                fontWeight: 700,
                padding: "10px 20px",
                borderRadius: "10px",
              }}
            >
              TokenTrim
            </div>
            <span style={{ fontSize: "24px", color: "#a1a1aa" }}>
              Meterline LLM Cost Optimizer
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div
              style={{
                fontSize: "64px",
                fontWeight: 800,
                lineHeight: 1.1,
                color: "#ffffff",
              }}
            >
              Cut LLM API costs without guessing.
            </div>
            <div style={{ fontSize: "30px", color: "#d4d4d8" }}>
              Compare 6 providers, prompt caching, batch pricing, and smart routing.
            </div>
          </div>

          <div style={{ fontSize: "24px", color: "#34d399", fontWeight: 600 }}>
            Run your free deterministic cost breakdown at TokenTrim
          </div>
        </div>
      ),
      {
        ...size,
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=60",
        },
      },
    );
  }

  const annualSavings = formatUsdCompact(reportView.result.annualSavings);
  const currentMonthly = formatUsdCompact(reportView.result.currentMonthlyTotal);
  const optimisedMonthly = formatUsdCompact(
    reportView.result.optimisedMonthlyTotal,
  );
  const percentSaved =
    reportView.result.currentMonthlyTotal > 0
      ? Math.round(
          (reportView.result.monthlySavings /
            reportView.result.currentMonthlyTotal) *
            100,
        )
      : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#09090b",
          color: "#fafafa",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                backgroundColor: "#10b981",
                color: "#09090b",
                fontSize: "26px",
                fontWeight: 800,
                padding: "10px 22px",
                borderRadius: "10px",
              }}
            >
              TokenTrim
            </div>
            <span style={{ fontSize: "24px", color: "#d4d4d8" }}>
              LLM Cost Optimization Report
            </span>
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#34d399",
              fontWeight: 700,
            }}
          >
            {percentSaved}% lower bill
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div
            style={{
              fontSize: "26px",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "2px",
              color: "#34d399",
            }}
          >
            Estimated Annual Savings
          </div>
          <div
            style={{
              fontSize: "96px",
              fontWeight: 800,
              lineHeight: 1.05,
              color: "#ffffff",
            }}
          >
            {annualSavings} / yr
          </div>
        </div>

        <div style={{ display: "flex", gap: "28px" }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              backgroundColor: "#18181b",
              border: "2px solid #27272a",
              borderRadius: "16px",
              padding: "24px 28px",
            }}
          >
            <span style={{ fontSize: "22px", color: "#a1a1aa" }}>
              Current Monthly Spend
            </span>
            <span style={{ fontSize: "44px", fontWeight: 700, color: "#f4f4f5" }}>
              {currentMonthly}/mo
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              backgroundColor: "#064e3b",
              border: "2px solid #10b981",
              borderRadius: "16px",
              padding: "24px 28px",
            }}
          >
            <span style={{ fontSize: "22px", color: "#a7f3d0" }}>
              Optimised Monthly Spend
            </span>
            <span style={{ fontSize: "44px", fontWeight: 800, color: "#ffffff" }}>
              {optimisedMonthly}/mo
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    },
  );
}
