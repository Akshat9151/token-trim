import { NextResponse } from "next/server";
import { optimizeWorkloadReport } from "@/lib/engine/optimizeWorkload";
import {
  extractClientIp,
  getIpHashSalt,
  readJsonBodyWithMaxBytes,
} from "@/lib/http/request";
import { getTimeBuckets, hashIpAddress } from "@/lib/intake/budgetStore";
import { generateReportId } from "@/lib/reports/reportId";
import {
  createSupabaseReportStore,
  getCatalogPricingCheckedOnSummary,
  type ReportStore,
} from "@/lib/reports/reportStore";
import {
  CreateReportRequestSchema,
  MAX_REPORT_BODY_BYTES,
} from "@/lib/reports/schema";

export type CreateReportErrorCode =
  | "body_too_large"
  | "invalid_request"
  | "storage_unavailable"
  | "rate_limited"
  | "save_failed";

export interface CreateReportSuccess {
  ok: true;
  id: string;
  url: string;
}

export interface CreateReportError {
  ok: false;
  code: CreateReportErrorCode;
  message: string;
}

export interface CreateReportDeps {
  createStore: () => ReportStore | null;
  getSalt: () => string;
  generateId: () => string;
  now: () => Date;
}

const MAX_ID_COLLISION_RETRIES = 3;

function defaultDeps(): CreateReportDeps {
  return {
    createStore: createSupabaseReportStore,
    getSalt: getIpHashSalt,
    generateId: generateReportId,
    now: () => new Date(),
  };
}

function errorResponse(
  status: number,
  code: CreateReportErrorCode,
  message: string,
): NextResponse<CreateReportError> {
  return NextResponse.json({ ok: false, code, message }, { status });
}

export async function handleCreateReportPost(
  request: Request,
  deps: CreateReportDeps = defaultDeps(),
): Promise<NextResponse<CreateReportSuccess | CreateReportError>> {
  const bodyResult = await readJsonBodyWithMaxBytes(
    request,
    MAX_REPORT_BODY_BYTES,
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

  const parsed = CreateReportRequestSchema.safeParse(bodyResult.body);
  if (!parsed.success) {
    return errorResponse(
      400,
      "invalid_request",
      parsed.error.issues[0]?.message ?? "Invalid workload lines.",
    );
  }

  const store = deps.createStore();
  if (!store) {
    return errorResponse(
      503,
      "storage_unavailable",
      "Report storage is not configured right now.",
    );
  }

  const { dayKey, tenMinuteBucket } = getTimeBuckets(deps.now());
  const ipHash = hashIpAddress(extractClientIp(request), deps.getSalt());
  const limit = await store.checkRateLimit({
    ipHash,
    tenMinuteBucket,
    dayKey,
  });

  if (!limit.allowed) {
    if (limit.reason === "rate_limit_10m" || limit.reason === "rate_limit_day") {
      return errorResponse(
        429,
        "rate_limited",
        "Too many reports created from this address. Please try again shortly.",
      );
    }
    return errorResponse(
      503,
      "storage_unavailable",
      "Could not verify report creation quota right now.",
    );
  }

  // Always compute results server-side from verified catalog prices.
  const recomputedResult = optimizeWorkloadReport(parsed.data.lines);
  const pricingCheckedOn = getCatalogPricingCheckedOnSummary();

  for (let attempt = 1; attempt <= MAX_ID_COLLISION_RETRIES; attempt += 1) {
    const id = deps.generateId();
    const inserted = await store.insertReport({
      id,
      workload: parsed.data.lines,
      result: recomputedResult,
      pricingCheckedOn,
    });

    if (inserted.ok) {
      return NextResponse.json(
        { ok: true, id, url: `/r/${id}` },
        { status: 201 },
      );
    }

    if (inserted.reason === "storage_error") {
      break;
    }
  }

  return errorResponse(
    500,
    "save_failed",
    "Could not save shareable report right now.",
  );
}

export async function POST(request: Request) {
  return handleCreateReportPost(request);
}
