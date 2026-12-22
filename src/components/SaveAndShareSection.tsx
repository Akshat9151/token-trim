"use client";

import { useMemo, useRef, useState } from "react";
import type { LeadApiError, LeadApiSuccess } from "@/app/api/leads/route";
import type { CreateReportError, CreateReportSuccess } from "@/app/api/reports/route";
import { ShareLinkActions } from "@/components/ShareLinkActions";
import {
  MAX_COMPANY_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_ROLE_LENGTH,
  SPEND_BAND_LABELS,
  SPEND_BANDS,
  type SpendBand,
} from "@/lib/leads/constants";
import type { WorkloadLine, WorkloadReport } from "@/lib/types";

interface SaveAndShareSectionProps {
  lines: readonly WorkloadLine[];
  report: WorkloadReport;
}

const INPUT_CLASS =
  "mt-1 w-full min-h-[48px] rounded-lg border border-zinc-400 bg-white px-3 py-2 text-base text-zinc-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

function isBasicEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function SaveAndShareSection({
  lines,
  report,
}: SaveAndShareSectionProps) {
  const workloadSignature = useMemo(() => JSON.stringify(lines), [lines]);
  const [savedReport, setSavedReport] = useState<{
    signature: string;
    id: string;
    url: string;
  } | null>(null);

  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<SpendBand | "">("");
  const [wantsCall, setWantsCall] = useState(
    report.savingsBand === "high_meterline",
  );
  const [priceAlertOptIn, setPriceAlertOptIn] = useState(
    report.savingsBand === "low_already_efficient",
  );
  const [honeypot, setHoneypot] = useState("");

  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadStatus, setLeadStatus] = useState<{
    kind: "success" | "warning" | "error";
    message: string;
    reportUrl?: string;
    signature: string;
  } | null>(null);

  const emailInputRef = useRef<HTMLInputElement>(null);

  const activeReport =
    savedReport && savedReport.signature === workloadSignature
      ? savedReport
      : null;

  const activeLeadStatus =
    leadStatus && leadStatus.signature === workloadSignature ? leadStatus : null;

  const ensureReportCreated = async (): Promise<
    { ok: true; id: string; url: string } | { ok: false; message: string }
  > => {
    if (activeReport) {
      return { ok: true, id: activeReport.id, url: activeReport.url };
    }

    const response = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines }),
    });
    const payload = (await response.json()) as
      | CreateReportSuccess
      | CreateReportError;

    if (!response.ok || !payload.ok) {
      return {
        ok: false,
        message: payload.ok
          ? "Could not generate public report link."
          : payload.message,
      };
    }

    setSavedReport({
      signature: workloadSignature,
      id: payload.id,
      url: payload.url,
    });
    return { ok: true, id: payload.id, url: payload.url };
  };

  const handleGenerateShareLink = async () => {
    setShareLoading(true);
    setShareError(null);
    try {
      const result = await ensureReportCreated();
      if (!result.ok) {
        setShareError(result.message);
      }
    } catch {
      setShareError(
        "Network error creating shareable report link. Your results stay visible above.",
      );
    } finally {
      setShareLoading(false);
    }
  };

  const validateEmailField = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) {
      return "Please enter your email address to save and receive this report.";
    }
    if (trimmed.length > MAX_EMAIL_LENGTH || !isBasicEmail(trimmed)) {
      return "Please enter a valid email address (for example, name@company.com).";
    }
    return null;
  };

  const handleLeadSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEmailTouched(true);
    const validationMessage = validateEmailField(email);
    if (validationMessage) {
      setEmailError(validationMessage);
      emailInputRef.current?.focus();
      return;
    }

    setLeadSubmitting(true);
    setLeadStatus(null);
    setShareError(null);

    try {
      const ensured = await ensureReportCreated();
      if (!ensured.ok) {
        setLeadStatus({
          kind: "error",
          message: ensured.message,
          signature: workloadSignature,
        });
        return;
      }

      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: ensured.id,
          email: email.trim(),
          company: company.trim() || undefined,
          role: role.trim() || undefined,
          spendBand: spendBand || null,
          wantsCall: report.monthlySavings >= 1_000 ? wantsCall : false,
          priceAlertOptIn:
            report.monthlySavings < 50 ? priceAlertOptIn : false,
          companyWebsite: honeypot,
        }),
      });

      const payload = (await response.json()) as LeadApiSuccess | LeadApiError;
      if (!response.ok || !payload.ok) {
        setLeadStatus({
          kind: "error",
          message: payload.ok
            ? "Could not save your report email."
            : payload.message,
          reportUrl: ensured.url,
          signature: workloadSignature,
        });
        return;
      }

      const isPartialWarning =
        payload.emailStatus === "failed" || payload.emailStatus === "cap_reached";

      setLeadStatus({
        kind: isPartialWarning ? "warning" : "success",
        message: payload.message,
        reportUrl: payload.reportUrl ?? ensured.url,
        signature: workloadSignature,
      });
    } catch {
      setLeadStatus({
        kind: "error",
        message:
          "Network error saving your report. You can still generate or copy a public report link above.",
        reportUrl: activeReport?.url,
        signature: workloadSignature,
      });
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="save-share-heading"
      className="grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
        <h2
          id="save-share-heading"
          className="text-lg font-semibold text-zinc-950"
        >
          Share This Breakdown
        </h2>
        <p className="mt-1 text-sm text-zinc-600">
          Generate a read-only public link with a preview card for teammates.
          Public links never include email addresses or company names.
        </p>

        <div className="mt-4">
          {!activeReport ? (
            <button
              type="button"
              onClick={handleGenerateShareLink}
              disabled={shareLoading}
              className="min-h-[44px] rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              {shareLoading ? "Creating public link..." : "Create shareable link"}
            </button>
          ) : (
            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-900">
                Public report ready
              </p>
              <ShareLinkActions reportPath={activeReport.url} />
            </div>
          )}
        </div>

        {shareError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
          >
            {shareError}
          </div>
        )}
      </div>

      <form
        aria-labelledby="lead-form-heading"
        onSubmit={handleLeadSubmit}
        noValidate
        className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs"
      >
        <h2
          id="lead-form-heading"
          className="text-lg font-semibold text-zinc-950"
        >
          Email Report &amp; Optional Follow-Up
        </h2>
        <p className="mt-1 text-sm text-zinc-600">
          Only shown after your breakdown. Enter your email to save a copy and
          receive the public link.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="lead-email"
              className="block text-sm font-medium text-zinc-900"
            >
              Email address <span aria-hidden="true">*</span>
            </label>
            <input
              ref={emailInputRef}
              id="lead-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="send"
              maxLength={MAX_EMAIL_LENGTH}
              value={email}
              aria-invalid={emailError ? "true" : undefined}
              aria-describedby={emailError ? "lead-email-error" : "lead-email-help"}
              onChange={(event) => {
                const next = event.target.value;
                setEmail(next);
                if (emailError && validateEmailField(next) === null) {
                  setEmailError(null);
                }
              }}
              onBlur={() => {
                if (email.trim().length > 0 || emailTouched) {
                  setEmailTouched(true);
                  setEmailError(validateEmailField(email));
                }
              }}
              className={INPUT_CLASS}
            />
            <p id="lead-email-help" className="mt-1 text-xs text-zinc-500">
              Never shared on the public report URL.
            </p>
            {emailError && (
              <p
                id="lead-email-error"
                role="alert"
                className="mt-1 text-xs font-medium text-rose-700"
              >
                {emailError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-company"
                className="block text-sm font-medium text-zinc-900"
              >
                Company (optional)
              </label>
              <input
                id="lead-company"
                name="company"
                type="text"
                autoComplete="organization"
                maxLength={MAX_COMPANY_LENGTH}
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="block text-sm font-medium text-zinc-900"
              >
                Role (optional)
              </label>
              <input
                id="lead-role"
                name="role"
                type="text"
                autoComplete="organization-title"
                maxLength={MAX_ROLE_LENGTH}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="lead-spend-band"
              className="block text-sm font-medium text-zinc-900"
            >
              Monthly LLM spend band (optional)
            </label>
            <select
              id="lead-spend-band"
              name="spendBand"
              value={spendBand}
              onChange={(event) =>
                setSpendBand(event.target.value as SpendBand | "")
              }
              className={INPUT_CLASS}
            >
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {SPEND_BAND_LABELS[band]}
                </option>
              ))}
            </select>
          </div>

          {report.monthlySavings >= 1_000 && (
            <div className="flex items-start gap-3 rounded-lg border border-zinc-300 bg-zinc-50 p-3">
              <input
                id="lead-wants-call"
                name="wantsCall"
                type="checkbox"
                checked={wantsCall}
                onChange={(event) => setWantsCall(event.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-700"
              />
              <label
                htmlFor="lead-wants-call"
                className="text-sm text-zinc-900"
              >
                <strong>Request a call with Meterline</strong> to review the
                additional 20% committed-capacity savings on your stack.
              </label>
            </div>
          )}

          {report.monthlySavings < 50 && (
            <div className="flex items-start gap-3 rounded-lg border border-zinc-300 bg-zinc-50 p-3">
              <input
                id="lead-price-alert"
                name="priceAlertOptIn"
                type="checkbox"
                checked={priceAlertOptIn}
                onChange={(event) => setPriceAlertOptIn(event.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-700"
              />
              <label
                htmlFor="lead-price-alert"
                className="text-sm text-zinc-900"
              >
                <strong>Tell me when prices drop for my stack</strong> so I get
                notified if a cheaper tier changes this math.
              </label>
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[9999px] h-px w-px overflow-hidden"
          >
            <label htmlFor="lead-company-website">Company website</label>
            <input
              id="lead-company-website"
              name="companyWebsite"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(event) => setHoneypot(event.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={leadSubmitting}
            className="min-h-[48px] w-full rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            {leadSubmitting ? "Saving report..." : "Save & email report"}
          </button>
        </div>

        {activeLeadStatus && (
          <div
            role={activeLeadStatus.kind === "error" ? "alert" : "status"}
            aria-live={
              activeLeadStatus.kind === "error" ? "assertive" : "polite"
            }
            className={`mt-4 space-y-3 rounded-lg border p-4 text-sm ${
              activeLeadStatus.kind === "error"
                ? "border-rose-300 bg-rose-50 text-rose-900"
                : activeLeadStatus.kind === "warning"
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-emerald-300 bg-emerald-50 text-emerald-950"
            }`}
          >
            <p className="font-medium">{activeLeadStatus.message}</p>
            {activeLeadStatus.reportUrl && (
              <ShareLinkActions reportPath={activeLeadStatus.reportUrl} />
            )}
          </div>
        )}
      </form>
    </section>
  );
}
