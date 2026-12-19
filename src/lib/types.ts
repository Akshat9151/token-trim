export type Provider =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export const PROVIDER_LABELS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  mistral: "Mistral AI",
  deepseek: "DeepSeek",
  together: "Together AI (Open-Weight)",
};

export const PROVIDER_ORDER: readonly Provider[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
];

export type ModelTier = "flagship" | "mid" | "smallest";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multi_step";

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat assistant",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code generation",
  rag_qa: "RAG / Q&A",
  agentic_multi_step: "Agentic / Multi-step",
};

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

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

export interface OptimizationLeverBreakdown {
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  totalOptimizationSavings: number;
  meterlineAdditionalSavings: number;
}

export interface ModelCandidateOption {
  provider: Provider;
  modelId: string;
  displayName: string;
  tier: ModelTier;
  estimatedMonthlyCost: number;
  monthlySavingsVsCurrent: number;
  tradeOff: string;
}

export interface WorkloadLineOptimization {
  line: WorkloadLine;
  currentModel: ModelPricing;
  recommendedModel: ModelPricing;
  routedSmallModel?: ModelPricing;
  routingShare: number;
  routingRationale: string;
  effectiveCacheHitRate: number;
  baselineCost: CurrentCostBreakdown;
  levers: OptimizationLeverBreakdown;
  optimisedMonthlyCost: number;
  costWithMeterline: number;
  reason: string;
  topOptions: readonly ModelCandidateOption[];
}

export type SavingsBand = "low_already_efficient" | "moderate" | "high_meterline";

export interface WorkloadReport {
  lines: readonly WorkloadLineOptimization[];
  currentMonthlyTotal: number;
  optimisedMonthlyTotal: number;
  meterlineMonthlyTotal: number;
  monthlySavings: number;
  annualSavings: number;
  monthlySavingsWithMeterline: number;
  annualSavingsWithMeterline: number;
  leverTotals: OptimizationLeverBreakdown;
  savingsBand: SavingsBand;
}
