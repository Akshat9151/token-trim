import { z } from "zod";
import {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_INTAKE_DESCRIPTION_LENGTH,
  MAX_REQUESTS_PER_MONTH,
} from "@/lib/intake/constants";
import { findModelById, MODEL_PRICING } from "@/lib/pricing/models";

export {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_INTAKE_DESCRIPTION_LENGTH,
  MAX_REQUESTS_PER_MONTH,
};

export const ProviderSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
]);

export const TaskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
]);

export const QualityRequirementSchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

export const FieldSourceSchema = z.enum(["stated", "inferred"]);

export const IntakeFieldSourcesSchema = z.object({
  provider: FieldSourceSchema,
  modelId: FieldSourceSchema,
  requestsPerMonth: FieldSourceSchema,
  avgInputTokens: FieldSourceSchema,
  avgOutputTokens: FieldSourceSchema,
  taskType: FieldSourceSchema,
  qualityRequirement: FieldSourceSchema,
  repeatedPrefixShare: FieldSourceSchema,
  batchableShare: FieldSourceSchema,
});

const RawIntakeLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  provider: ProviderSchema.nullable(),
  modelId: z.string().trim().min(1).nullable(),
  requestsPerMonth: z
    .number()
    .int()
    .min(1)
    .max(MAX_REQUESTS_PER_MONTH),
  avgInputTokens: z
    .number()
    .int()
    .min(1)
    .max(MAX_AVG_INPUT_TOKENS),
  avgOutputTokens: z
    .number()
    .int()
    .min(1)
    .max(MAX_AVG_OUTPUT_TOKENS),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  sources: IntakeFieldSourcesSchema,
});

function normalizeCatalogReference(
  line: z.infer<typeof RawIntakeLineSchema>,
): z.infer<typeof RawIntakeLineSchema> {
  if (line.modelId === null) {
    return line;
  }

  // Exact match (preferred when both provider and modelId align).
  if (line.provider !== null) {
    const exact = findModelById(line.modelId, line.provider);
    if (exact) {
      return line;
    }
  }

  // Allow catalog lookup by modelId alone in case the provider field missed.
  const byModel = MODEL_PRICING.find(
    (entry) => entry.modelId === line.modelId,
  );
  if (byModel) {
    return {
      ...line,
      provider: byModel.provider,
    };
  }

  // Any uncatalogued or legacy model name (e.g. "GPT-4-class") becomes null so
  // the user selects a current verified model during review.
  return {
    ...line,
    modelId: null,
    sources: {
      ...line.sources,
      modelId: "inferred",
    },
  };
}

export const IntakeLineSchema = RawIntakeLineSchema.transform(
  normalizeCatalogReference,
);

export const IntakeOutputSchema = z.object({
  lines: z.array(IntakeLineSchema).min(1).max(8),
});

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Please describe your LLM workload before analyzing.")
    .max(
      MAX_INTAKE_DESCRIPTION_LENGTH,
      `Description must be ${MAX_INTAKE_DESCRIPTION_LENGTH} characters or fewer.`,
    ),
});

export type FieldSource = z.infer<typeof FieldSourceSchema>;
export type IntakeFieldSources = z.infer<typeof IntakeFieldSourcesSchema>;
export type IntakeLine = z.infer<typeof IntakeLineSchema>;
export type IntakeOutput = z.infer<typeof IntakeOutputSchema>;
export type IntakeRequest = z.infer<typeof IntakeRequestSchema>;

export type IntakeParseResult =
  | { ok: true; data: IntakeOutput }
  | {
      ok: false;
      code: "invalid_json" | "schema_validation_failed";
      message: string;
    };

/**
 * Strips Markdown code fences or leading/trailing commentary around a JSON object.
 */
export function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

export function parseIntakeModelOutput(rawText: string): IntakeParseResult {
  const jsonCandidate = extractJsonText(rawText);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonCandidate);
  } catch {
    return {
      ok: false,
      code: "invalid_json",
      message: "Model output could not be parsed as valid JSON.",
    };
  }

  const validated = IntakeOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      code: "schema_validation_failed",
      message:
        validated.error.issues[0]?.message ??
        "Model output failed workload schema validation.",
    };
  }

  return {
    ok: true,
    data: validated.data,
  };
}
