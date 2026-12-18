import { MODEL_PRICING } from "@/lib/pricing/models";
import type {
  CurrentCostBreakdown,
  ModelPricing,
  WorkloadLine,
} from "@/lib/types";

const TOKENS_PER_MILLION = 1_000_000;

export class UnknownModelError extends Error {
  constructor(modelId: string) {
    super(`Unknown model pricing for modelId: ${modelId}`);
    this.name = "UnknownModelError";
  }
}

function assertNonNegativeFinite(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative finite number`);
  }
}

export function calculateCurrentMonthlyCost(
  line: WorkloadLine,
  catalog: readonly ModelPricing[] = MODEL_PRICING,
): CurrentCostBreakdown {
  assertNonNegativeFinite(line.requestsPerMonth, "requestsPerMonth");
  assertNonNegativeFinite(line.avgInputTokens, "avgInputTokens");
  assertNonNegativeFinite(line.avgOutputTokens, "avgOutputTokens");

  const model = catalog.find(
    (entry) =>
      entry.modelId === line.modelId && entry.provider === line.provider,
  );
  if (!model) {
    throw new UnknownModelError(`${line.provider}/${line.modelId}`);
  }

  const monthlyInputTokens = line.requestsPerMonth * line.avgInputTokens;
  const monthlyOutputTokens = line.requestsPerMonth * line.avgOutputTokens;

  const monthlyInputCost =
    (monthlyInputTokens / TOKENS_PER_MILLION) * model.inputPer1M;
  const monthlyOutputCost =
    (monthlyOutputTokens / TOKENS_PER_MILLION) * model.outputPer1M;

  return {
    lineId: line.id,
    modelId: line.modelId,
    monthlyInputTokens,
    monthlyOutputTokens,
    monthlyInputCost,
    monthlyOutputCost,
    totalMonthlyCost: monthlyInputCost + monthlyOutputCost,
  };
}
