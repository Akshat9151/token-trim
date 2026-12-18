import { describe, expect, it } from "vitest";
import {
  calculateCurrentMonthlyCost,
  UnknownModelError,
} from "@/lib/engine/currentCost";
import type { WorkloadLine } from "@/lib/types";

const BASE_WORKLOAD: WorkloadLine = {
  id: "support-bot",
  label: "Support assistant",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 300,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixShare: 0.6,
  batchableShare: 0,
};

describe("calculateCurrentMonthlyCost", () => {
  it("calculates input, output, and total monthly cost from per-1M pricing", () => {
    const result = calculateCurrentMonthlyCost(BASE_WORKLOAD);

    expect(result.monthlyInputTokens).toBe(60_000_000);
    expect(result.monthlyOutputTokens).toBe(12_000_000);
    expect(result.monthlyInputCost).toBeCloseTo(480, 6);
    expect(result.monthlyOutputCost).toBeCloseTo(480, 6);
    expect(result.totalMonthlyCost).toBeCloseTo(960, 6);
  });

  it("returns zero cost when requestsPerMonth is zero", () => {
    const result = calculateCurrentMonthlyCost({
      ...BASE_WORKLOAD,
      requestsPerMonth: 0,
    });

    expect(result.monthlyInputTokens).toBe(0);
    expect(result.monthlyOutputTokens).toBe(0);
    expect(result.monthlyInputCost).toBe(0);
    expect(result.monthlyOutputCost).toBe(0);
    expect(result.totalMonthlyCost).toBe(0);
  });

  it("throws UnknownModelError for an unknown model or provider mismatch", () => {
    expect(() =>
      calculateCurrentMonthlyCost({
        ...BASE_WORKLOAD,
        modelId: "non-existent-model",
      }),
    ).toThrow(UnknownModelError);

    expect(() =>
      calculateCurrentMonthlyCost({
        ...BASE_WORKLOAD,
        provider: "anthropic",
      }),
    ).toThrow(UnknownModelError);
  });

  it("throws RangeError for negative request counts", () => {
    expect(() =>
      calculateCurrentMonthlyCost({
        ...BASE_WORKLOAD,
        requestsPerMonth: -10,
      }),
    ).toThrow(RangeError);
  });
});
