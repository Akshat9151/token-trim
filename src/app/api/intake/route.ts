import { NextResponse } from "next/server";
import {
  calculateGeminiIntakeCost,
  createSupabaseBudgetStore,
  ESTIMATED_MAX_INPUT_TOKENS,
  estimateMaxIntakeReservationUsd,
  getTimeBuckets,
  hashIpAddress,
  MAX_OUTPUT_TOKENS,
  MAX_PROVIDER_ATTEMPTS,
  type IntakeBudgetStore,
} from "@/lib/intake/budgetStore";
import {
  callGeminiIntake,
  ProviderHttpError,
  ProviderTimeoutError,
  type IntakeModelCaller,
} from "@/lib/intake/geminiClient";
import {
  IntakeRequestSchema,
  parseIntakeModelOutput,
  type IntakeOutput,
} from "@/lib/intake/schema";

export type IntakeErrorCode =
  | "ai_disabled"
  | "missing_api_key"
  | "storage_unavailable"
  | "invalid_request"
  | "input_too_long"
  | "rate_limited"
  | "spend_cap_reached"
  | "provider_timeout"
  | "provider_error"
  | "intake_parse_failed";

export interface IntakeApiSuccess {
  ok: true;
  data: IntakeOutput;
}

export interface IntakeApiError {
  ok: false;
  code: IntakeErrorCode;
  message: string;
}

export interface IntakeHandlerDeps {
  isEnabled: () => boolean;
  getApiKey: () => string | undefined;
  getSalt: () => string;
  createBudgetStore: () => IntakeBudgetStore | null;
  callModel: IntakeModelCaller;
  now: () => Date;
}

function defaultDeps(): IntakeHandlerDeps {
  return {
    isEnabled: () => process.env.AI_INTAKE_ENABLED === "true",
    getApiKey: () => process.env.GEMINI_API_KEY,
    getSalt: () => process.env.IP_HASH_SALT ?? "token-trim-default-salt",
    createBudgetStore: createSupabaseBudgetStore,
    callModel: callGeminiIntake,
    now: () => new Date(),
  };
}

function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function errorResponse(
  status: number,
  code: IntakeErrorCode,
  message: string,
): NextResponse<IntakeApiError> {
  return NextResponse.json({ ok: false, code, message }, { status });
}

export async function handleIntakePost(
  request: Request,
  deps: IntakeHandlerDeps = defaultDeps(),
): Promise<NextResponse<IntakeApiSuccess | IntakeApiError>> {
  if (!deps.isEnabled()) {
    return errorResponse(
      503,
      "ai_disabled",
      "AI intake is currently off. Please enter your workload in the manual form below.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(
      400,
      "invalid_request",
      "Request body must be valid JSON.",
    );
  }

  const requestValidation = IntakeRequestSchema.safeParse(body);
  if (!requestValidation.success) {
    const rawDescription =
      typeof (body as { description?: unknown })?.description === "string"
        ? (body as { description: string }).description.trim()
        : "";
    const isLengthError = rawDescription.length > 1_000;
    return errorResponse(
      400,
      isLengthError ? "input_too_long" : "invalid_request",
      requestValidation.error.issues[0]?.message ??
        "Invalid workload description.",
    );
  }

  const apiKey = deps.getApiKey();
  if (!apiKey) {
    return errorResponse(
      503,
      "missing_api_key",
      "AI intake is not configured yet. Please fill in the manual workload form below.",
    );
  }

  const budgetStore = deps.createBudgetStore();
  if (!budgetStore) {
    return errorResponse(
      503,
      "storage_unavailable",
      "Rate-limit and spend-cap storage is unavailable. Falling back to manual form.",
    );
  }

  const { dayKey, tenMinuteBucket } = getTimeBuckets(deps.now());
  const ipHash = hashIpAddress(extractClientIp(request), deps.getSalt());
  const reservedUsd = estimateMaxIntakeReservationUsd();

  const reservation = await budgetStore.reserveSlot({
    ipHash,
    tenMinuteBucket,
    dayKey,
    reserveUsd: reservedUsd,
  });

  if (!reservation.allowed) {
    if (
      reservation.reason === "rate_limit_10m" ||
      reservation.reason === "rate_limit_day"
    ) {
      return errorResponse(
        429,
        "rate_limited",
        "You have reached the plain-English intake rate limit. Please fill in the manual form below.",
      );
    }
    if (reservation.reason === "spend_cap_reached") {
      return errorResponse(
        503,
        "spend_cap_reached",
        "Today's shared AI intake budget has been reached. The manual calculator still works fully below.",
      );
    }
    return errorResponse(
      503,
      "storage_unavailable",
      "Could not verify intake quota right now. Please use the manual form below.",
    );
  }

  let totalActualUsd = 0;
  let lastErrorCode: IntakeErrorCode = "intake_parse_failed";
  let lastErrorMessage =
    "Could not turn that description into structured workload lines. Please fill in the manual form below.";

  try {
    for (let attempt = 1; attempt <= MAX_PROVIDER_ATTEMPTS; attempt += 1) {
      try {
        const providerResult = await deps.callModel(
          requestValidation.data.description,
          apiKey,
        );
        totalActualUsd += calculateGeminiIntakeCost(
          providerResult.inputTokens,
          providerResult.outputTokens,
        );

        const parsed = parseIntakeModelOutput(providerResult.rawText);
        if (parsed.ok) {
          return NextResponse.json(
            { ok: true, data: parsed.data },
            { status: 200 },
          );
        }

        lastErrorCode = "intake_parse_failed";
        lastErrorMessage =
          "The AI output did not match our workload schema. Please review and adjust manually below.";
      } catch (error) {
        if (error instanceof ProviderTimeoutError) {
          totalActualUsd += calculateGeminiIntakeCost(
            ESTIMATED_MAX_INPUT_TOKENS,
            MAX_OUTPUT_TOKENS,
          );
          lastErrorCode = "provider_timeout";
          lastErrorMessage =
            "AI intake timed out. Please retry or use the manual form below.";
          continue;
        }

        if (error instanceof ProviderHttpError) {
          lastErrorCode = "provider_error";
          lastErrorMessage =
            "The AI provider could not process that request. Please use the manual form below.";
          if (!error.retryable) {
            break;
          }
          continue;
        }

        lastErrorCode = "provider_error";
        lastErrorMessage =
          "Unexpected error running AI intake. Please use the manual form below.";
        break;
      }
    }
  } finally {
    await budgetStore
      .reconcileSpend({
        dayKey,
        reservedUsd,
        actualUsd: totalActualUsd,
      })
      .catch(() => undefined);
  }

  const errorStatus = lastErrorCode === "provider_timeout" ? 504 : 502;
  return errorResponse(errorStatus, lastErrorCode, lastErrorMessage);
}

export async function POST(request: Request) {
  return handleIntakePost(request);
}
