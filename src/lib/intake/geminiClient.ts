import { MAX_OUTPUT_TOKENS } from "@/lib/intake/budgetStore";
import {
  buildIntakeSystemPrompt,
  buildIntakeUserPrompt,
} from "@/lib/intake/prompt";

export const INTAKE_MODEL_ID = "gemini-3.5-flash-lite";
export const INTAKE_TIMEOUT_MS = 10_000;

export interface ProviderCallResult {
  rawText: string;
  inputTokens: number;
  outputTokens: number;
}

export class ProviderTimeoutError extends Error {
  constructor() {
    super("Gemini intake request timed out.");
    this.name = "ProviderTimeoutError";
  }
}

export class ProviderHttpError extends Error {
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "ProviderHttpError";
    this.statusCode = statusCode;
    this.retryable = statusCode >= 500 || statusCode === 408;
  }
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

export type IntakeModelCaller = (
  description: string,
  apiKey: string,
) => Promise<ProviderCallResult>;

export async function callGeminiIntake(
  description: string,
  apiKey: string,
): Promise<ProviderCallResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${INTAKE_MODEL_ID}:generateContent`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildIntakeSystemPrompt() }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: buildIntakeUserPrompt(description) }],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(INTAKE_TIMEOUT_MS),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new ProviderTimeoutError();
    }
    throw new ProviderHttpError(502, "Network error reaching Gemini API.");
  }

  if (!response.ok) {
    throw new ProviderHttpError(
      response.status,
      `Gemini API returned HTTP ${response.status}.`,
    );
  }

  const payload = (await response.json()) as GeminiGenerateResponse;
  const rawText =
    payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("") ?? "";

  // Fall back to worst-case token ceilings when usageMetadata is omitted so spend
  // tracking never undercounts real calls.
  const inputTokens = payload.usageMetadata?.promptTokenCount ?? 2_500;
  const outputTokens =
    payload.usageMetadata?.candidatesTokenCount ?? MAX_OUTPUT_TOKENS;

  return {
    rawText,
    inputTokens,
    outputTokens,
  };
}
