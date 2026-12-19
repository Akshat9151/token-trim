import type {
  ModelPricing,
  ModelTier,
  QualityRequirement,
  TaskType,
} from "@/lib/types";

export const QUALITY_TIER_MATRIX: Record<
  QualityRequirement,
  readonly ModelTier[]
> = {
  must_stay_frontier: ["flagship"],
  good_enough: ["mid", "flagship"],
  cheapest_that_works: ["smallest", "mid", "flagship"],
};

/**
 * Assumed share of incoming requests safe to route from a mid/flagship primary
 * model to a smallest-tier model when qualityRequirement allows hybrid routing.
 */
export const EASY_ROUTING_SPLIT_BY_TASK: Record<TaskType, number> = {
  classification_extraction: 0.7,
  summarisation: 0.6,
  chat: 0.5,
  rag_qa: 0.4,
  code_generation: 0.25,
  agentic_multi_step: 0.2,
};

export const ROUTING_RATIONALE_BY_TASK: Record<TaskType, string> = {
  classification_extraction:
    "Assumed 70% of incoming classification and extraction inputs follow fixed schemas that small models handle reliably; remaining 30% stay on the primary model.",
  summarisation:
    "Assumed 60% of short/single-source summaries require straightforward compression suitable for small models; longer multi-document briefs stay on the primary model.",
  chat:
    "Assumed 50% of chat turns are FAQ lookups, greetings, or short follow-ups suitable for a small model, leaving nuanced reasoning on the primary model.",
  rag_qa:
    "Assumed 40% of RAG queries have direct factual answers in retrieved chunks, while 60% require synthesis across multiple passages.",
  code_generation:
    "Assumed 25% of code tasks are boilerplate or syntax transforms safe for small models, reserving 75% for stronger architectural reasoning.",
  agentic_multi_step:
    "Assumed only 20% of intermediate sub-tasks (formatting, status checks) can be offloaded to small models without hurting tool-call reliability.",
};

/**
 * Minimum tier safeguard for tasks where tiny models fail too often when the
 * user chooses "cheapest that works".
 */
const TASK_ALLOWED_TIERS_OVERRIDE: Partial<
  Record<TaskType, Partial<Record<QualityRequirement, readonly ModelTier[]>>>
> = {
  agentic_multi_step: {
    cheapest_that_works: ["mid", "flagship"],
  },
};

export function getAllowedTiers(
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
): readonly ModelTier[] {
  const override = TASK_ALLOWED_TIERS_OVERRIDE[taskType]?.[qualityRequirement];
  return override ?? QUALITY_TIER_MATRIX[qualityRequirement];
}

export function getEligibleModels(
  catalog: readonly ModelPricing[],
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
): readonly ModelPricing[] {
  const allowed = getAllowedTiers(taskType, qualityRequirement);
  return catalog.filter((model) => allowed.includes(model.tier));
}
