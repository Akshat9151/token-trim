import { describe, expect, it, vi } from "vitest";
import {
  handleIntakePost,
  type IntakeHandlerDeps,
} from "@/app/api/intake/route";
import {
  APP_DAILY_SPEND_CAP_USD,
  calculateGeminiIntakeCost,
  MAX_REQUESTS_PER_10_MIN,
  type IntakeBudgetStore,
} from "@/lib/intake/budgetStore";
import {
  ProviderHttpError,
  ProviderTimeoutError,
} from "@/lib/intake/geminiClient";
import { MAX_INTAKE_DESCRIPTION_LENGTH } from "@/lib/intake/schema";

const VALID_JSON_TEXT = JSON.stringify({
  lines: [
    {
      label: "Support bot",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 300,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchableShare: 0,
      sources: {
        provider: "stated",
        modelId: "inferred",
        requestsPerMonth: "stated",
        avgInputTokens: "inferred",
        avgOutputTokens: "inferred",
        taskType: "stated",
        qualityRequirement: "inferred",
        repeatedPrefixShare: "stated",
        batchableShare: "inferred",
      },
    },
  ],
});

function buildRequest(description: string): Request {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.10",
    },
    body: JSON.stringify({ description }),
  });
}

function createInMemoryBudgetStore(initialSpendUsd = 0): {
  store: IntakeBudgetStore;
  getSpendUsd: () => number;
} {
  const hits10m = new Map<string, number>();
  let reservedTotal = initialSpendUsd;

  const store: IntakeBudgetStore = {
    async reserveSlot({ ipHash, tenMinuteBucket, reserveUsd }) {
      if (reservedTotal + reserveUsd > APP_DAILY_SPEND_CAP_USD) {
        return { allowed: false, reason: "spend_cap_reached" };
      }
      const key = `${ipHash}:${tenMinuteBucket}`;
      const count = (hits10m.get(key) ?? 0) + 1;
      if (count > MAX_REQUESTS_PER_10_MIN) {
        return { allowed: false, reason: "rate_limit_10m" };
      }
      hits10m.set(key, count);
      reservedTotal += reserveUsd;
      return { allowed: true };
    },
    async reconcileSpend({ reservedUsd, actualUsd }) {
      reservedTotal = Math.max(0, reservedTotal - reservedUsd + actualUsd);
    },
  };

  return {
    store,
    getSpendUsd: () => reservedTotal,
  };
}

function makeDeps(
  overrides: Partial<IntakeHandlerDeps> = {},
): IntakeHandlerDeps {
  const { store } = createInMemoryBudgetStore();
  return {
    isEnabled: () => true,
    getApiKey: () => "test-gemini-key",
    getSalt: () => "test-salt",
    createBudgetStore: () => store,
    callModel: vi.fn(async () => ({
      rawText: VALID_JSON_TEXT,
      inputTokens: 450,
      outputTokens: 220,
    })),
    now: () => new Date("2026-12-20T06:00:00Z"),
    ...overrides,
  };
}

describe("POST /api/intake handler", () => {
  it("returns ai_disabled (503) without calling provider when AI_INTAKE_ENABLED is false", async () => {
    const callModel = vi.fn();
    const res = await handleIntakePost(
      buildRequest("40k chats a month on GPT"),
      makeDeps({ isEnabled: () => false, callModel }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(503);
    expect(json.ok).toBe(false);
    expect(json.code).toBe("ai_disabled");
    expect(callModel).not.toHaveBeenCalled();
  });

  it("rejects descriptions longer than 1000 chars before touching storage or provider", async () => {
    const callModel = vi.fn();
    const createBudgetStore = vi.fn();
    const tooLong = "x".repeat(MAX_INTAKE_DESCRIPTION_LENGTH + 1);

    const res = await handleIntakePost(
      buildRequest(tooLong),
      makeDeps({ callModel, createBudgetStore }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(400);
    expect(json.ok).toBe(false);
    expect(json.code).toBe("input_too_long");
    expect(createBudgetStore).not.toHaveBeenCalled();
    expect(callModel).not.toHaveBeenCalled();
  });

  it("validates mocked provider output, returns structured lines, and reconciles exact spend", async () => {
    const memory = createInMemoryBudgetStore();
    const res = await handleIntakePost(
      buildRequest("40k support chats a month with a long system prompt"),
      makeDeps({ createBudgetStore: () => memory.store }),
    );
    const json = (await res.json()) as {
      ok: boolean;
      data?: { lines: Array<{ modelId: string | null }> };
    };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.data?.lines).toHaveLength(1);
    expect(json.data?.lines[0].modelId).toBe("gpt-6.3-astra");
    expect(memory.getSpendUsd()).toBeCloseTo(
      calculateGeminiIntakeCost(450, 220),
      10,
    );
  });

  it("retries once on invalid JSON and returns fallback error when both attempts fail", async () => {
    const callModel = vi
      .fn()
      .mockResolvedValueOnce({
        rawText: "not json",
        inputTokens: 300,
        outputTokens: 50,
      })
      .mockResolvedValueOnce({
        rawText: '{"lines": []}',
        inputTokens: 300,
        outputTokens: 40,
      });

    const res = await handleIntakePost(
      buildRequest("40k chats a month"),
      makeDeps({ callModel }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(502);
    expect(json.ok).toBe(false);
    expect(json.code).toBe("intake_parse_failed");
    expect(callModel).toHaveBeenCalledTimes(2);
  });

  it("returns provider_timeout (504) if retries time out", async () => {
    const callModel = vi.fn().mockRejectedValue(new ProviderTimeoutError());
    const res = await handleIntakePost(
      buildRequest("40k chats a month"),
      makeDeps({ callModel }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(504);
    expect(json.code).toBe("provider_timeout");
    expect(callModel).toHaveBeenCalledTimes(2);
  });

  it("does not retry non-retryable 4xx provider errors", async () => {
    const callModel = vi
      .fn()
      .mockRejectedValue(new ProviderHttpError(400, "Bad request"));

    const res = await handleIntakePost(
      buildRequest("40k chats a month"),
      makeDeps({ callModel }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(502);
    expect(json.code).toBe("provider_error");
    expect(callModel).toHaveBeenCalledTimes(1);
  });

  it("blocks the (N+1)th request per IP window with HTTP 429 before calling provider", async () => {
    const memory = createInMemoryBudgetStore();
    const callModel = vi.fn(async () => ({
      rawText: VALID_JSON_TEXT,
      inputTokens: 300,
      outputTokens: 150,
    }));
    const deps = makeDeps({
      createBudgetStore: () => memory.store,
      callModel,
    });

    for (let i = 0; i < MAX_REQUESTS_PER_10_MIN; i += 1) {
      const okRes = await handleIntakePost(buildRequest("40k chats"), deps);
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await handleIntakePost(buildRequest("40k chats"), deps);
    const blockedJson = (await blockedRes.json()) as {
      ok: boolean;
      code: string;
    };

    expect(blockedRes.status).toBe(429);
    expect(blockedJson.code).toBe("rate_limited");
    expect(callModel).toHaveBeenCalledTimes(MAX_REQUESTS_PER_10_MIN);
  });

  it("blocks calls when daily spend cap would be exceeded without calling provider", async () => {
    const memory = createInMemoryBudgetStore(APP_DAILY_SPEND_CAP_USD - 0.001);
    const callModel = vi.fn();

    const res = await handleIntakePost(
      buildRequest("40k chats a month"),
      makeDeps({
        createBudgetStore: () => memory.store,
        callModel,
      }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(503);
    expect(json.ok).toBe(false);
    expect(json.code).toBe("spend_cap_reached");
    expect(callModel).not.toHaveBeenCalled();
  });

  it("fails closed with 503 when shared storage is not configured", async () => {
    const callModel = vi.fn();
    const res = await handleIntakePost(
      buildRequest("40k chats a month"),
      makeDeps({ createBudgetStore: () => null, callModel }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(503);
    expect(json.code).toBe("storage_unavailable");
    expect(callModel).not.toHaveBeenCalled();
  });
});
