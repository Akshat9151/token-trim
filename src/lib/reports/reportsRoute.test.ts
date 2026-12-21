import { describe, expect, it, vi } from "vitest";
import {
  handleCreateReportPost,
  type CreateReportDeps,
} from "@/app/api/reports/route";
import { optimizeWorkloadReport } from "@/lib/engine/optimizeWorkload";
import {
  buildPublicReportView,
  type StoredReportRecord,
} from "@/lib/reports/publicView";
import {
  generateReportId,
  isValidReportId,
} from "@/lib/reports/reportId";
import {
  MAX_REPORTS_PER_10_MIN,
  type ReportStore,
} from "@/lib/reports/reportStore";
import type { WorkloadLine } from "@/lib/types";

const SAMPLE_LINE: WorkloadLine = {
  id: "line-1",
  label: "Support assistant",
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

function createInMemoryReportStore(): {
  store: ReportStore;
  savedReports: Map<string, StoredReportRecord>;
} {
  const savedReports = new Map<string, StoredReportRecord>();
  const hits10m = new Map<string, number>();

  const store: ReportStore = {
    async checkRateLimit({ ipHash, tenMinuteBucket }) {
      const key = `${ipHash}:${tenMinuteBucket}`;
      const count = (hits10m.get(key) ?? 0) + 1;
      if (count > MAX_REPORTS_PER_10_MIN) {
        return { allowed: false, reason: "rate_limit_10m" };
      }
      hits10m.set(key, count);
      return { allowed: true };
    },
    async insertReport({ id, workload, result, pricingCheckedOn }) {
      if (savedReports.has(id)) {
        return { ok: false, reason: "duplicate_id" };
      }
      savedReports.set(id, {
        id,
        created_at: "2026-12-21T14:00:00Z",
        workload: [...workload],
        result,
        pricing_checked_on: pricingCheckedOn,
      });
      return { ok: true };
    },
    async getReportById(id) {
      const rec = savedReports.get(id);
      return rec ? buildPublicReportView(rec) : null;
    },
  };

  return { store, savedReports };
}

function makeReportRequest(body: unknown): Request {
  return new Request("http://localhost/api/reports", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "198.51.100.42",
    },
    body: JSON.stringify(body),
  });
}

function makeDeps(overrides: Partial<CreateReportDeps> = {}): CreateReportDeps {
  const memory = createInMemoryReportStore();
  return {
    createStore: () => memory.store,
    getSalt: () => "test-salt",
    generateId: generateReportId,
    now: () => new Date("2026-12-21T14:00:00Z"),
    ...overrides,
  };
}

describe("reports, public view, and POST /api/reports", () => {
  it("generates unique 12-character URL-safe report IDs and validates format", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      const id = generateReportId();
      expect(isValidReportId(id)).toBe(true);
      expect(id.length).toBe(12);
      ids.add(id);
    }
    expect(ids.size).toBe(100);
    expect(isValidReportId("short")).toBe(false);
    expect(isValidReportId("../../etc/passwd")).toBe(false);
  });

  it("buildPublicReportView strips email, company, and any lead fields", () => {
    const expectedResult = optimizeWorkloadReport([SAMPLE_LINE]);
    const recordWithSensitiveExtras = {
      id: "AbCdEf123456",
      created_at: "2026-12-21T14:00:00Z",
      workload: [SAMPLE_LINE],
      result: expectedResult,
      pricing_checked_on: "2026-12-18 to 2026-12-19",
      email: "founder@secretcorp.example",
      company: "Secret Corp",
      role: "CTO",
      leads: [{ email: "hidden@secretcorp.example" }],
    } as unknown as StoredReportRecord & Record<string, unknown>;

    const publicView = buildPublicReportView(recordWithSensitiveExtras);
    const serialized = JSON.stringify(publicView);

    expect(serialized).not.toContain("founder@secretcorp.example");
    expect(serialized).not.toContain("Secret Corp");
    expect(serialized).not.toContain("hidden@secretcorp.example");
    expect(Object.keys(publicView).sort()).toEqual([
      "createdAt",
      "id",
      "pricingCheckedOn",
      "result",
      "workload",
    ]);
  });

  it("ignores client-supplied result numbers and recomputes deterministically on the server", async () => {
    const memory = createInMemoryReportStore();
    const expected = optimizeWorkloadReport([SAMPLE_LINE]);

    const res = await handleCreateReportPost(
      makeReportRequest({
        lines: [SAMPLE_LINE],
        result: {
          monthlySavings: 1_000_000,
          annualSavings: 12_000_000,
          optimisedMonthlyTotal: 0,
        },
      }),
      makeDeps({ createStore: () => memory.store }),
    );
    const json = (await res.json()) as { ok: boolean; id?: string; url?: string };

    expect(res.status).toBe(201);
    expect(json.ok).toBe(true);
    expect(json.id).toBeDefined();

    const stored = memory.savedReports.get(json.id ?? "");
    expect(stored).toBeDefined();
    expect(stored?.result.monthlySavings).toBeCloseTo(expected.monthlySavings, 8);
    expect(stored?.result.annualSavings).toBeCloseTo(expected.annualSavings, 8);
    expect(stored?.result.annualSavings).not.toBe(12_000_000);
  });

  it("enforces per-IP rate limits with HTTP 429 on report creation", async () => {
    const memory = createInMemoryReportStore();
    const deps = makeDeps({ createStore: () => memory.store });

    for (let i = 0; i < MAX_REPORTS_PER_10_MIN; i += 1) {
      const okRes = await handleCreateReportPost(
        makeReportRequest({ lines: [SAMPLE_LINE] }),
        deps,
      );
      expect(okRes.status).toBe(201);
    }

    const blockedRes = await handleCreateReportPost(
      makeReportRequest({ lines: [SAMPLE_LINE] }),
      deps,
    );
    const blockedJson = (await blockedRes.json()) as {
      ok: boolean;
      code: string;
    };

    expect(blockedRes.status).toBe(429);
    expect(blockedJson.code).toBe("rate_limited");
  });

  it("rejects oversized payloads before querying storage", async () => {
    const createStore = vi.fn();
    const oversizedLabel = "x".repeat(35_000);
    const res = await handleCreateReportPost(
      makeReportRequest({
        lines: [{ ...SAMPLE_LINE, label: oversizedLabel }],
      }),
      makeDeps({ createStore }),
    );
    const json = (await res.json()) as { ok: boolean; code: string };

    expect(res.status).toBe(413);
    expect(json.code).toBe("body_too_large");
    expect(createStore).not.toHaveBeenCalled();
  });
});
