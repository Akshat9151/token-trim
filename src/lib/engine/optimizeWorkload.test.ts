import { describe, expect, it } from "vitest";
import {
  classifySavingsBand,
  optimizeWorkloadLine,
  optimizeWorkloadReport,
  resolveEffectiveCacheHitRate,
} from "@/lib/engine/optimizeWorkload";
import { findModelById } from "@/lib/pricing/models";
import type { WorkloadLine } from "@/lib/types";

const FRONTIER_CHAT_LINE: WorkloadLine = {
  id: "support-bot",
  label: "Customer support assistant",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 400,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixShare: 0.6,
  batchableShare: 0.25,
};

const NIGHTLY_TAGGER_LINE: WorkloadLine = {
  id: "nightly-tagger",
  label: "Nightly ticket tagging",
  provider: "anthropic",
  modelId: "claude-fable-5-2",
  requestsPerMonth: 200_000,
  avgInputTokens: 1_200,
  avgOutputTokens: 120,
  taskType: "classification_extraction",
  qualityRequirement: "cheapest_that_works",
  repeatedPrefixShare: 0.5,
  batchableShare: 1.0,
};

describe("optimizeWorkload", () => {
  it("keeps lever savings strictly additive with zero double-counting", () => {
    const result = optimizeWorkloadLine(FRONTIER_CHAT_LINE);
    const { levers, baselineCost, optimisedMonthlyCost } = result;

    const summedLevers =
      levers.downgradeSavings +
      levers.cachingSavings +
      levers.batchSavings +
      levers.routingSavings;

    expect(summedLevers).toBeCloseTo(
      baselineCost.totalMonthlyCost - optimisedMonthlyCost,
      8,
    );
    expect(levers.totalOptimizationSavings).toBeCloseTo(summedLevers, 8);
    // Caching and batching must be computed on the post-downgrade target model,
    // not the discarded flagship model, so optimised cost stays non-negative.
    expect(optimisedMonthlyCost).toBeGreaterThan(0);
    expect(result.recommendedModel.tier).not.toBe("smallest");
    expect(result.routingShare).toBe(0.5);
  });

  it("never double-discounts cached prefix tokens when batchableShare is 1.0", () => {
    const result = optimizeWorkloadLine({
      ...FRONTIER_CHAT_LINE,
      qualityRequirement: "must_stay_frontier",
      provider: "mistral",
      modelId: "mistral-large-4",
      repeatedPrefixShare: 0.8,
      batchableShare: 1.0,
    });

    // Only the remaining 20% uncached input and 100% output receive the 50% batch discount.
    const inputM = (40_000 * 2_000) / 1_000_000;
    const outputM = (40_000 * 400) / 1_000_000;
    const expectedBatchSavings =
      0.5 * (inputM * (1 - 0.8) * 0.7 + outputM * 2.1);

    expect(result.levers.batchSavings).toBeCloseTo(expectedBatchSavings, 6);
    expect(result.routingShare).toBe(0);
    expect(result.levers.routingSavings).toBe(0);
  });

  it("respects must_stay_frontier by disallowing mid/small downgrades and routing", () => {
    const result = optimizeWorkloadLine({
      ...FRONTIER_CHAT_LINE,
      qualityRequirement: "must_stay_frontier",
    });

    expect(result.recommendedModel.tier).toBe("flagship");
    expect(result.routingShare).toBe(0);
    expect(result.levers.routingSavings).toBe(0);
    expect(result.topOptions.every((opt) => opt.tier === "flagship")).toBe(
      true,
    );
  });

  it("prevents smallest-tier recommendation for agentic_multi_step even on cheapest_that_works", () => {
    const result = optimizeWorkloadLine({
      ...NIGHTLY_TAGGER_LINE,
      taskType: "agentic_multi_step",
      qualityRequirement: "cheapest_that_works",
    });

    expect(result.recommendedModel.tier).not.toBe("smallest");
    expect(result.routedSmallModel?.tier).toBe("smallest");
    expect(result.routingShare).toBe(0.2);
  });

  it("returns zero caching and batching savings when target model omits those levers", () => {
    const qwen = findModelById("Qwen/Qwen3.5-9B", "together");
    expect(qwen).toBeDefined();

    const result = optimizeWorkloadLine(
      {
        ...NIGHTLY_TAGGER_LINE,
        provider: "together",
        modelId: "Qwen/Qwen3.5-9B",
      },
      qwen ? [qwen] : [],
    );

    expect(result.levers.downgradeSavings).toBe(0);
    expect(result.levers.cachingSavings).toBe(0);
    expect(result.levers.batchSavings).toBe(0);
    expect(result.levers.routingSavings).toBe(0);
  });

  it("handles zero requests without negative costs or NaN", () => {
    const result = optimizeWorkloadLine({
      ...FRONTIER_CHAT_LINE,
      requestsPerMonth: 0,
    });

    expect(result.baselineCost.totalMonthlyCost).toBe(0);
    expect(result.optimisedMonthlyCost).toBe(0);
    expect(result.costWithMeterline).toBe(0);
    expect(result.levers.totalOptimizationSavings).toBe(0);
  });

  it("disables caching hits at tiny request volumes and flags low savings honestly", () => {
    expect(resolveEffectiveCacheHitRate(50)).toBe(0);
    expect(resolveEffectiveCacheHitRate(250)).toBe(0.6);
    expect(resolveEffectiveCacheHitRate(500)).toBe(0.9);

    const lowVolume = optimizeWorkloadReport([
      {
        ...FRONTIER_CHAT_LINE,
        requestsPerMonth: 50,
      },
    ]);

    expect(lowVolume.leverTotals.cachingSavings).toBe(0);
    expect(lowVolume.monthlySavings).toBeLessThan(50);
    expect(lowVolume.savingsBand).toBe("low_already_efficient");
  });

  it("aggregates multi-line savings, annual impact, and Meterline 20% committed discount", () => {
    const report = optimizeWorkloadReport([
      FRONTIER_CHAT_LINE,
      NIGHTLY_TAGGER_LINE,
    ]);

    expect(report.lines).toHaveLength(2);
    expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12, 8);
    expect(report.meterlineMonthlyTotal).toBeCloseTo(
      report.optimisedMonthlyTotal * 0.8,
      8,
    );
    expect(report.savingsBand).toBe(classifySavingsBand(report.monthlySavings));
    expect(report.savingsBand).toBe("high_meterline");
  });
});
