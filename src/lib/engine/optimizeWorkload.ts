import { calculateCurrentMonthlyCost, UnknownModelError } from "@/lib/engine/currentCost";
import { MODEL_PRICING } from "@/lib/pricing/models";
import {
  EASY_ROUTING_SPLIT_BY_TASK,
  getEligibleModels,
  ROUTING_RATIONALE_BY_TASK,
} from "@/lib/pricing/tiers";
import type {
  ModelCandidateOption,
  ModelPricing,
  OptimizationLeverBreakdown,
  SavingsBand,
  WorkloadLine,
  WorkloadLineOptimization,
  WorkloadReport,
} from "@/lib/types";

const TOKENS_PER_MILLION = 1_000_000;
const METERLINE_COMMITTED_DISCOUNT = 0.2;
const HIGH_SAVINGS_THRESHOLD_USD = 1_000;
const LOW_SAVINGS_THRESHOLD_USD = 50;

function clampFraction(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${fieldName} must be between 0 and 1`);
  }
  return value;
}

/**
 * Low-request workloads do not keep short-TTL provider caches warm, so we
 * discount cache hit assumptions at low monthly request volumes.
 */
export function resolveEffectiveCacheHitRate(requestsPerMonth: number): number {
  if (requestsPerMonth >= 500) {
    return 0.9;
  }
  if (requestsPerMonth >= 100) {
    return 0.6;
  }
  return 0;
}

function unoptimizedCostForModel(
  inputMillions: number,
  outputMillions: number,
  model: ModelPricing,
): number {
  return inputMillions * model.inputPer1M + outputMillions * model.outputPer1M;
}

interface CacheAndBatchOutcome {
  costAfterCaching: number;
  cachingSavings: number;
  costAfterBatch: number;
  batchSavings: number;
}

function applyCachingAndBatch(
  inputMillions: number,
  outputMillions: number,
  repeatedPrefixShare: number,
  batchableShare: number,
  effectiveHitRate: number,
  model: ModelPricing,
): CacheAndBatchOutcome {
  const baseCost = unoptimizedCostForModel(inputMillions, outputMillions, model);

  let cachingSavings = 0;
  if (
    model.cacheReadPer1M !== undefined &&
    repeatedPrefixShare > 0 &&
    effectiveHitRate > 0 &&
    inputMillions > 0
  ) {
    const prefixInput = inputMillions * repeatedPrefixShare;
    const uncachedPrefixCost = prefixInput * model.inputPer1M;
    const writeRate = model.cacheWritePer1M ?? model.inputPer1M;
    const cachedPrefixCost =
      prefixInput * effectiveHitRate * model.cacheReadPer1M +
      prefixInput * (1 - effectiveHitRate) * writeRate;
    cachingSavings = Math.max(0, uncachedPrefixCost - cachedPrefixCost);
  }

  const costAfterCaching = baseCost - cachingSavings;

  // Apply batch discount only to output tokens and non-prefix input tokens so
  // prompt-cached prefix reads are never discounted twice.
  let batchSavings = 0;
  if (model.batchDiscount && model.batchDiscount > 0 && batchableShare > 0) {
    const batchEligibleInputCost =
      inputMillions * (1 - repeatedPrefixShare) * model.inputPer1M;
    const batchEligibleOutputCost = outputMillions * model.outputPer1M;
    batchSavings =
      batchableShare *
      model.batchDiscount *
      (batchEligibleInputCost + batchEligibleOutputCost);
  }

  const costAfterBatch = Math.max(0, costAfterCaching - batchSavings);

  return {
    costAfterCaching,
    cachingSavings,
    costAfterBatch,
    batchSavings,
  };
}

function describeCandidateTradeOff(
  candidate: ModelPricing,
  currentModel: ModelPricing,
): string {
  const features: string[] = [];
  if (candidate.tier === "flagship") {
    features.push("Frontier tier quality");
  } else if (candidate.tier === "mid") {
    features.push("Balanced cost vs. quality");
  } else {
    features.push("Lowest per-token cost");
  }

  if (candidate.cacheReadPer1M !== undefined) {
    features.push("supports prompt caching");
  } else {
    features.push("no prompt caching");
  }

  if (candidate.batchDiscount) {
    features.push(`${Math.round(candidate.batchDiscount * 100)}% batch API`);
  } else {
    features.push("no async batch discount");
  }

  if (candidate.modelId === currentModel.modelId && candidate.provider === currentModel.provider) {
    features.push("current baseline model");
  }

  return `${features[0]}; ${features.slice(1).join(", ")}.`;
}

function buildLineReason(
  currentModel: ModelPricing,
  recommendedModel: ModelPricing,
  levers: OptimizationLeverBreakdown,
  routedSmallModel: ModelPricing | undefined,
  routingShare: number,
): string {
  if (levers.totalOptimizationSavings <= 0.01) {
    return `${currentModel.displayName} already sits near the cost floor for this quality tier and volume.`;
  }

  const parts: string[] = [];
  if (recommendedModel.modelId !== currentModel.modelId || recommendedModel.provider !== currentModel.provider) {
    parts.push(`switch from ${currentModel.displayName} to ${recommendedModel.displayName}`);
  }
  if (levers.cachingSavings > 0.01) {
    parts.push("enable prefix prompt caching");
  }
  if (levers.batchSavings > 0.01) {
    parts.push("move delay-tolerant traffic to batch pricing");
  }
  if (routedSmallModel && levers.routingSavings > 0.01) {
    parts.push(
      `route ${Math.round(routingShare * 100)}% of simpler requests to ${routedSmallModel.displayName}`,
    );
  }

  const joined = parts.join(", ");
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`;
}

export function optimizeWorkloadLine(
  line: WorkloadLine,
  catalog: readonly ModelPricing[] = MODEL_PRICING,
): WorkloadLineOptimization {
  const repeatedPrefixShare = clampFraction(
    line.repeatedPrefixShare,
    "repeatedPrefixShare",
  );
  const batchableShare = clampFraction(line.batchableShare, "batchableShare");

  const baselineCost = calculateCurrentMonthlyCost(line, catalog);
  const currentModel = catalog.find(
    (entry) =>
      entry.modelId === line.modelId && entry.provider === line.provider,
  );
  if (!currentModel) {
    throw new UnknownModelError(`${line.provider}/${line.modelId}`);
  }

  const inputMillions = baselineCost.monthlyInputTokens / TOKENS_PER_MILLION;
  const outputMillions = baselineCost.monthlyOutputTokens / TOKENS_PER_MILLION;
  const effectiveCacheHitRate = resolveEffectiveCacheHitRate(
    line.requestsPerMonth,
  );

  const eligibleModels = getEligibleModels(
    catalog,
    line.taskType,
    line.qualityRequirement,
  );

  // Pick the cheapest eligible model strictly on standard list cost; never
  // downgrade into an ineligible tier or upgrade to a pricier option.
  let recommendedModel = currentModel;
  let recommendedBaseCost = baselineCost.totalMonthlyCost;

  for (const candidate of eligibleModels) {
    const candidateCost = unoptimizedCostForModel(
      inputMillions,
      outputMillions,
      candidate,
    );
    if (candidateCost < recommendedBaseCost) {
      recommendedBaseCost = candidateCost;
      recommendedModel = candidate;
    }
  }

  const downgradeSavings = Math.max(
    0,
    baselineCost.totalMonthlyCost - recommendedBaseCost,
  );

  // Evaluate caching and batch strictly on the recommended target model so
  // savings on a replaced frontier model are never double-counted.
  const targetOutcome = applyCachingAndBatch(
    inputMillions,
    outputMillions,
    repeatedPrefixShare,
    batchableShare,
    effectiveCacheHitRate,
    recommendedModel,
  );

  // Route only a task-safe share of easy requests to the cheapest smallest
  // model, and only when the recommended model is not already smallest or
  // locked to frontier-only.
  let routingShare = 0;
  let routingRationale =
    "Routing disabled because quality requirement is locked to frontier models.";
  let routedSmallModel: ModelPricing | undefined;
  let routingSavings = 0;

  if (line.qualityRequirement !== "must_stay_frontier") {
    if (recommendedModel.tier === "smallest") {
      routingRationale =
        "Routing skipped because the recommended model is already in the smallest tier.";
    } else {
      const smallestModels = catalog.filter(
        (entry) => entry.tier === "smallest",
      );
      let cheapestSmallCost = Number.POSITIVE_INFINITY;
      for (const smallCandidate of smallestModels) {
        const smallOutcome = applyCachingAndBatch(
          inputMillions,
          outputMillions,
          repeatedPrefixShare,
          batchableShare,
          effectiveCacheHitRate,
          smallCandidate,
        );
        if (smallOutcome.costAfterBatch < cheapestSmallCost) {
          cheapestSmallCost = smallOutcome.costAfterBatch;
          routedSmallModel = smallCandidate;
        }
      }

      const candidateShare = EASY_ROUTING_SPLIT_BY_TASK[line.taskType];
      if (
        routedSmallModel &&
        cheapestSmallCost < targetOutcome.costAfterBatch &&
        candidateShare > 0
      ) {
        routingShare = candidateShare;
        routingRationale = ROUTING_RATIONALE_BY_TASK[line.taskType];
        routingSavings =
          routingShare * (targetOutcome.costAfterBatch - cheapestSmallCost);
      } else {
        routedSmallModel = undefined;
        routingRationale =
          "Routing yielded zero additional savings beyond the primary model.";
      }
    }
  }

  const optimisedMonthlyCost = Math.max(
    0,
    targetOutcome.costAfterBatch - routingSavings,
  );
  const totalOptimizationSavings =
    downgradeSavings +
    targetOutcome.cachingSavings +
    targetOutcome.batchSavings +
    routingSavings;

  const meterlineAdditionalSavings =
    optimisedMonthlyCost * METERLINE_COMMITTED_DISCOUNT;
  const costWithMeterline = optimisedMonthlyCost - meterlineAdditionalSavings;

  const levers: OptimizationLeverBreakdown = {
    downgradeSavings,
    cachingSavings: targetOutcome.cachingSavings,
    batchSavings: targetOutcome.batchSavings,
    routingSavings,
    totalOptimizationSavings,
    meterlineAdditionalSavings,
  };

  const rankedCandidates = [...eligibleModels]
    .map((candidate) => {
      const outcome = applyCachingAndBatch(
        inputMillions,
        outputMillions,
        repeatedPrefixShare,
        batchableShare,
        effectiveCacheHitRate,
        candidate,
      );
      return {
        provider: candidate.provider,
        modelId: candidate.modelId,
        displayName: candidate.displayName,
        tier: candidate.tier,
        estimatedMonthlyCost: outcome.costAfterBatch,
        monthlySavingsVsCurrent: Math.max(
          0,
          baselineCost.totalMonthlyCost - outcome.costAfterBatch,
        ),
        tradeOff: describeCandidateTradeOff(candidate, currentModel),
      } satisfies ModelCandidateOption;
    })
    .sort((a, b) => a.estimatedMonthlyCost - b.estimatedMonthlyCost);

  return {
    line,
    currentModel,
    recommendedModel,
    routedSmallModel,
    routingShare,
    routingRationale,
    effectiveCacheHitRate,
    baselineCost,
    levers,
    optimisedMonthlyCost,
    costWithMeterline,
    reason: buildLineReason(
      currentModel,
      recommendedModel,
      levers,
      routedSmallModel,
      routingShare,
    ),
    topOptions: rankedCandidates.slice(0, 3),
  };
}

export function classifySavingsBand(monthlySavings: number): SavingsBand {
  if (monthlySavings >= HIGH_SAVINGS_THRESHOLD_USD) {
    return "high_meterline";
  }
  if (monthlySavings < LOW_SAVINGS_THRESHOLD_USD) {
    return "low_already_efficient";
  }
  return "moderate";
}

export function optimizeWorkloadReport(
  lines: readonly WorkloadLine[],
  catalog: readonly ModelPricing[] = MODEL_PRICING,
): WorkloadReport {
  const optimizedLines = lines.map((line) =>
    optimizeWorkloadLine(line, catalog),
  );

  let currentMonthlyTotal = 0;
  let optimisedMonthlyTotal = 0;
  let meterlineMonthlyTotal = 0;
  const leverTotals: OptimizationLeverBreakdown = {
    downgradeSavings: 0,
    cachingSavings: 0,
    batchSavings: 0,
    routingSavings: 0,
    totalOptimizationSavings: 0,
    meterlineAdditionalSavings: 0,
  };

  for (const item of optimizedLines) {
    currentMonthlyTotal += item.baselineCost.totalMonthlyCost;
    optimisedMonthlyTotal += item.optimisedMonthlyCost;
    meterlineMonthlyTotal += item.costWithMeterline;
    leverTotals.downgradeSavings += item.levers.downgradeSavings;
    leverTotals.cachingSavings += item.levers.cachingSavings;
    leverTotals.batchSavings += item.levers.batchSavings;
    leverTotals.routingSavings += item.levers.routingSavings;
    leverTotals.totalOptimizationSavings += item.levers.totalOptimizationSavings;
    leverTotals.meterlineAdditionalSavings +=
      item.levers.meterlineAdditionalSavings;
  }

  const monthlySavings = Math.max(
    0,
    currentMonthlyTotal - optimisedMonthlyTotal,
  );
  const monthlySavingsWithMeterline = Math.max(
    0,
    currentMonthlyTotal - meterlineMonthlyTotal,
  );

  return {
    lines: optimizedLines,
    currentMonthlyTotal,
    optimisedMonthlyTotal,
    meterlineMonthlyTotal,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    monthlySavingsWithMeterline,
    annualSavingsWithMeterline: monthlySavingsWithMeterline * 12,
    leverTotals,
    savingsBand: classifySavingsBand(monthlySavings),
  };
}
