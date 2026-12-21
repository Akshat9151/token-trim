import { z } from "zod";
import {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
  ProviderSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
} from "@/lib/intake/schema";
import { findModelById } from "@/lib/pricing/models";
import type { WorkloadLine } from "@/lib/types";

export const MAX_REPORT_LINES = 12;
export const MAX_REPORT_BODY_BYTES = 32_768;

const ReportWorkloadLineSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    label: z.string().trim().min(1).max(80),
    provider: ProviderSchema,
    modelId: z.string().trim().min(1).max(120),
    requestsPerMonth: z.number().int().min(0).max(MAX_REQUESTS_PER_MONTH),
    avgInputTokens: z.number().int().min(1).max(MAX_AVG_INPUT_TOKENS),
    avgOutputTokens: z.number().int().min(1).max(MAX_AVG_OUTPUT_TOKENS),
    taskType: TaskTypeSchema,
    qualityRequirement: QualityRequirementSchema,
    repeatedPrefixShare: z.number().min(0).max(1),
    batchableShare: z.number().min(0).max(1),
  })
  .strict()
  .superRefine((line, ctx) => {
    const model = findModelById(line.modelId, line.provider);
    if (!model) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Model "${line.modelId}" is not in the catalog for provider "${line.provider}".`,
      });
    }
  });

export const CreateReportRequestSchema = z
  .object({
    lines: z.array(ReportWorkloadLineSchema).min(1).max(MAX_REPORT_LINES),
  })
  // Ignore extra keys if a client sends redundant fields, but validate only `lines`.
  .transform((payload): { lines: WorkloadLine[] } => ({
    lines: payload.lines,
  }));

export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;
