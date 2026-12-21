import { NextResponse } from "next/server";
import {
  extractClientIp,
  getIpHashSalt,
  readJsonBodyWithMaxBytes,
} from "@/lib/http/request";
import { getTimeBuckets, hashIpAddress } from "@/lib/intake/budgetStore";
import {
  sendLeadReportEmail,
  type SendLeadEmailParams,
  type SendLeadEmailResult,
} from "@/lib/leads/email";
import {
  createSupabaseLeadStore,
  hashEmailAddress,
  type LeadStore,
} from "@/lib/leads/leadStore";
import {
  LeadRequestSchema,
  MAX_LEAD_BODY_BYTES,
} from "@/lib/leads/schema";

export type LeadEmailStatus =
  | "sent"
  | "failed"
  | "cap_reached"
  | "duplicate_skipped"
  | "skipped";

export type LeadErrorCode =
  | "body_too_large"
  | "invalid_request"
  | "storage_unavailable"
  | "rate_limited"
  | "email_rate_limited"
  | "report_not_found"
  | "save_failed";

export interface LeadApiSuccess {
  ok: true;
  saved: boolean;
  duplicate: boolean;
  emailStatus: LeadEmailStatus;
  reportUrl?: string;
  message: string;
}

export interface LeadApiError {
  ok: false;
  code: LeadErrorCode;
  message: string;
}

export interface LeadHandlerDeps {
  createStore: () => LeadStore | null;
  getSalt: () => string;
  getResendApiKey: () => string | undefined;
  getEmailFrom: () => string | undefined;
  getSiteUrl: () => string | undefined;
  sendEmail: (params: SendLeadEmailParams) => Promise<SendLeadEmailResult>;
  now: () => Date;
}

function defaultDeps(): LeadHandlerDeps {
  return {
    createStore: createSupabaseLeadStore,
    getSalt: getIpHashSalt,
    getResendApiKey: () => process.env.RESEND_API_KEY,
    getEmailFrom: () => process.env.EMAIL_FROM,
    getSiteUrl: () => process.env.SITE_URL,
    sendEmail: sendLeadReportEmail,
    now: () => new Date(),
  };
}

function errorResponse(
  status: number,
  code: LeadErrorCode,
  message: string,
): NextResponse<LeadApiError> {
  return NextResponse.json({ ok: false, code, message }, { status });
}

export async function handleLeadPost(
  request: Request,
  deps: LeadHandlerDeps = defaultDeps(),
): Promise<NextResponse<LeadApiSuccess | LeadApiError>> {
  const bodyResult = await readJsonBodyWithMaxBytes(
    request,
    MAX_LEAD_BODY_BYTES,
  );
  if (!bodyResult.ok) {
    return errorResponse(
      bodyResult.code === "body_too_large" ? 413 : 400,
      bodyResult.code === "body_too_large"
        ? "body_too_large"
        : "invalid_request",
      bodyResult.message,
    );
  }

  // Silently discard honeypot submissions before validating other fields or touching storage.
  const rawBody = bodyResult.body as { companyWebsite?: unknown } | null;
  if (
    rawBody &&
    typeof rawBody === "object" &&
    typeof rawBody.companyWebsite === "string" &&
    rawBody.companyWebsite.trim().length > 0
  ) {
    return NextResponse.json(
      {
        ok: true,
        saved: false,
        duplicate: false,
        emailStatus: "skipped",
        message: "Thank you. Your submission was received.",
      },
      { status: 200 },
    );
  }

  const parsed = LeadRequestSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "invalid_request",
      parsed.error.issues[0]?.message ?? "Please check your submission fields.",
    );
  }

  const store = deps.createStore();
  if (!store) {
    return errorResponse(
      503,
      "storage_unavailable",
      "Lead storage is not configured right now.",
    );
  }

  const salt = deps.getSalt();
  const { dayKey, tenMinuteBucket } = getTimeBuckets(deps.now());
  const ipHash = hashIpAddress(extractClientIp(request), salt);
  const emailHash = hashEmailAddress(parsed.data.email, salt);

  const limit = await store.checkRateLimit({
    ipHash,
    emailHash,
    tenMinuteBucket,
    dayKey,
  });

  if (!limit.allowed) {
    if (limit.reason === "rate_limit_email") {
      return errorResponse(
        429,
        "email_rate_limited",
        "Too many submissions for this email address today. Please copy your report link directly.",
      );
    }
    if (limit.reason === "rate_limit_ip") {
      return errorResponse(
        429,
        "rate_limited",
        "Too many lead submissions from your connection. Please try again later.",
      );
    }
    return errorResponse(
      503,
      "storage_unavailable",
      "Could not verify lead submission limits right now.",
    );
  }

  const report = await store.getReportSummary(parsed.data.reportId);
  if (!report) {
    return errorResponse(
      404,
      "report_not_found",
      "The referenced report could not be found.",
    );
  }

  const reportUrl = `/r/${parsed.data.reportId}`;
  const eligibleForCall = report.monthlySavings >= 1_000;
  const normalizedWantsCall = eligibleForCall && parsed.data.wantsCall;

  const insertOutcome = await store.insertLeadIfNew({
    reportId: parsed.data.reportId,
    email: parsed.data.email,
    company: parsed.data.company,
    role: parsed.data.role,
    spendBand: parsed.data.spendBand,
    wantsCall: normalizedWantsCall,
    priceAlertOptIn: parsed.data.priceAlertOptIn,
  });

  if (insertOutcome.status === "error") {
    return errorResponse(
      500,
      "save_failed",
      "Could not save your lead details right now.",
    );
  }

  if (insertOutcome.status === "duplicate") {
    return NextResponse.json(
      {
        ok: true,
        saved: true,
        duplicate: true,
        emailStatus: "duplicate_skipped",
        reportUrl,
        message:
          "This report is already saved for your email. Your shareable link is ready below.",
      },
      { status: 200 },
    );
  }

  const emailSlotReserved = await store.reserveGlobalEmailSlot(dayKey);
  if (!emailSlotReserved) {
    return NextResponse.json(
      {
        ok: true,
        saved: true,
        duplicate: false,
        emailStatus: "cap_reached",
        reportUrl,
        message:
          "Report saved, but today's email quota was reached so no email was sent. Copy or open your report link below.",
      },
      { status: 200 },
    );
  }

  const resendApiKey = deps.getResendApiKey();
  if (!resendApiKey) {
    await store.releaseGlobalEmailSlot(dayKey).catch(() => undefined);
    return NextResponse.json(
      {
        ok: true,
        saved: true,
        duplicate: false,
        emailStatus: "failed",
        reportUrl,
        message:
          "Saved, but the email could not be sent right now. Your report link is visible below.",
      },
      { status: 200 },
    );
  }

  const emailResult = await deps.sendEmail({
    to: parsed.data.email,
    reportId: parsed.data.reportId,
    report,
    wantsCall: normalizedWantsCall,
    priceAlertOptIn: parsed.data.priceAlertOptIn,
    apiKey: resendApiKey,
    fromAddress: deps.getEmailFrom(),
    siteUrl: deps.getSiteUrl(),
  });

  if (!emailResult.ok) {
    await store.releaseGlobalEmailSlot(dayKey).catch(() => undefined);
    return NextResponse.json(
      {
        ok: true,
        saved: true,
        duplicate: false,
        emailStatus: "failed",
        reportUrl,
        message:
          "Saved, but the email could not be sent. Copy or open your report link below.",
      },
      { status: 200 },
    );
  }

  await store.markLeadEmailSent(insertOutcome.leadId).catch(() => undefined);

  return NextResponse.json(
    {
      ok: true,
      saved: true,
      duplicate: false,
      emailStatus: "sent",
      reportUrl,
      message: normalizedWantsCall
        ? "Report saved, emailed, and your Meterline walkthrough request has been recorded."
        : "Report saved and emailed. Your shareable link is also ready below.",
    },
    { status: 200 },
  );
}

export async function POST(request: Request) {
  return handleLeadPost(request);
}
