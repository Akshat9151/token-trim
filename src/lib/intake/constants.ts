export const MAX_INTAKE_DESCRIPTION_LENGTH = 1_000;
export const MAX_REQUESTS_PER_MONTH = 1_000_000_000;
export const MAX_AVG_INPUT_TOKENS = 2_000_000;
export const MAX_AVG_OUTPUT_TOKENS = 500_000;

export type FieldSource = "stated" | "inferred";
export type IntakeFieldKey =
  | "provider"
  | "modelId"
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "qualityRequirement"
  | "repeatedPrefixShare"
  | "batchableShare";

export type IntakeFieldSources = Record<IntakeFieldKey, FieldSource>;

export interface IntakeLine {
  label: string;
  provider:
    | "openai"
    | "anthropic"
    | "google"
    | "mistral"
    | "deepseek"
    | "together"
    | null;
  modelId: string | null;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType:
    | "chat"
    | "classification_extraction"
    | "summarisation"
    | "code_generation"
    | "rag_qa"
    | "agentic_multi_step";
  qualityRequirement:
    | "must_stay_frontier"
    | "good_enough"
    | "cheapest_that_works";
  repeatedPrefixShare: number;
  batchableShare: number;
  sources: IntakeFieldSources;
}
