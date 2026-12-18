export type Provider = "openai" | "anthropic" | "google";

export type ModelTier = "flagship" | "mid" | "smallest";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multi_step";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export interface WorkloadLine {
  id: string;
  label: string;
  provider: Provider;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Fraction from 0 to 1 representing input tokens in a repeated prefix. */
  repeatedPrefixShare: number;
  /** Fraction from 0 to 1 representing requests that can wait up to 24 hours. */
  batchableShare: number;
}

export interface ModelPricing {
  provider: Provider;
  modelId: string;
  displayName: string;
  tier: ModelTier;
  inputPer1M: number;
  outputPer1M: number;
  cacheWritePer1M?: number;
  cacheReadPer1M?: number;
  /** Fractional discount off standard input/output rates, e.g. 0.5 for 50% off. */
  batchDiscount?: number;
  sourceUrl: string;
  checkedOn: string;
}

export interface CurrentCostBreakdown {
  lineId: string;
  modelId: string;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  monthlyInputCost: number;
  monthlyOutputCost: number;
  totalMonthlyCost: number;
}
