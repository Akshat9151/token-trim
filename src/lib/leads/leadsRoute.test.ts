import { describe, expect, it, vi } from "vitest";
import {
  handleLeadPost,
  type LeadHandlerDeps,
} from "@/app/api/leads/route";
import { optimizeWorkloadReport } from "@/lib/engine/optimizeWorkload";
import { buildReportEmailContent } from "@/lib/leads/email";
import {
  MAX_GLOBAL_EMAILS_PER_DAY,
  MAX_LEAD_EMAIL_PER_DAY,
  MAX_LEAD_IP_PER_10_MIN,
  type LeadStore,
} from "@/lib/leads/leadStore";
import { LeadRequestSchema } from "@/lib/leads/schema";
import type { WorkloadLine } from "@/lib/types";

const HIGH_SAVINGS_WORKLOAD: WorkloadLine = {
  id: "line-1",
  label: "Enterprise support bot",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 120_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixShare: 0.6,
  batchableShare: 0.25,
};

interface SavedLeadRecord {
  id: string;
  reportId: string;
  email: string;
  wantsCall: boolean;
  priceAlertOptIn: boolean;
  emailSent: boolean;
}

function createInMemoryLeadStore(initialGlobalEmails = 0): {
  store: LeadStore;
  leads: SavedLeadRecord[];
  getGlobalEmailCount: () => number;
} {
  const leads: SavedLeadRecord[] = [];
  const ipHits = new Map<string, number>();
  const emailHits = new Map<string, number>();
  let globalEmailCount = initialGlobalEmails;
  const report = optimizeWorkloadReport([HIGH_SAVINGS_WORKLOAD]);

  const store: LeadStore = {
    async checkRateLimit({ ipHash, emailHash, tenMinuteBucket, dayKey }) {
      const ipKey = `${ipHash}:${tenMinuteBucket}`;
      const nextIp = (ipHits.get(ipKey) ?? 0) + 1;
      if (nextIp > MAX_LEAD_IP_PER_10_MIN) {
        return { allowed: false, reason: "rate_limit_ip" };
      }
      const emKey = `${emailHash}:${dayKey}`;
      const nextEmail = (emailHits.get(emKey) ?? 0) + 1;
      if (nextEmail > MAX_LEAD_EMAIL_PER_DAY) {
        return { allowed: false, reason: "rate_limit_email" };
      }
      ipHits.set(ipKey, nextIp);
      emailHits.set(emKey, nextEmail);
      return { allowed: true };
    },
    async getReportSummary(reportId) {
      return reportId === "AbCdEf123456" ? report : null;
    },
    async insertLeadIfNew({ reportId, email, wantsCall, priceAlertOptIn }) {
      const existing = leads.find(
        (lead) => lead.reportId === reportId && lead.email === email,
      );
      if (existing) {
        return { status: "duplicate" };
      }
      const id = `lead-${leads.length + 1}`;
      leads.push({
        id,
        reportId,
        email,
        wantsCall,
        priceAlertOptIn,
        emailSent: false,
      });
      return { status: "created", leadId: id };
    },
    async reserveGlobalEmailSlot() {
      if (globalEmailCount >= MAX_GLOBAL_EMAILS_PER_DAY) {
        return false;
      }
      globalEmailCount += 1;
      return true;
    },
    async releaseGlobalEmailSlot() {
      globalEmailCount = Math.max(0, globalEmailCount - 1);
    },
    async markLeadEmailSent(leadId) {
      const row = leads.find((item) => item.id === leadId);
      if (row) {
        row.emailSent = true;
      }
    },
  };

  return {
    store,
    leads,
    getGlobalEmailCount: () => globalEmailCount,
  };
}

function makeLeadRequest(
  body: unknown,
  ip = "203.0.113.55",
): Request {
  return new Request("http://localhost/api/leads", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

function makeDeps(overrides: Partial<LeadHandlerDeps> = {}): LeadHandlerDeps {
  const memory = createInMemoryLeadStore();
  return {
    createStore: () => memory.store,
    getSalt: () => "test-salt",
    getResendApiKey: () => "re_test_123",
    getEmailFrom: () => "TokenTrim <reports@khetitak.in>",
    getSiteUrl: () => "https://token-trim-beta.vercel.app",
    sendEmail: vi.fn(async () => ({ ok: true as const })),
    now: () => new Date("2026-12-21T14:00:00Z"),
    ...overrides,
  };
}

describe("lead schema, abuse controls, and POST /api/leads", () => {
  it("rejects invalid email addresses and over-long company or role fields", () => {
    const badEmail = LeadRequestSchema.safeParse({
      reportId: "AbCdEf123456",
      email: "not-an-email",
    });
    expect(badEmail.success).toBe(false);

    const longCompany = LeadRequestSchema.safeParse({
      reportId: "AbCdEf123456",
      email: "cto@example.com",
      company: "a".repeat(120),
    });
    expect(longCompany.success).toBe(false);
  });

  it("drops honeypot-filled submissions without storing or emailing", async () => {
    const memory = createInMemoryLeadStore();
    const sendEmail = vi.fn();

    const res = await handleLeadPost(
      makeLeadRequest({
        reportId: "AbCdEf123456",
        email: "bot@spam.example",
        companyWebsite: "https://spam.example",
      }),
      makeDeps({ createStore: () => memory.store, sendEmail }),
    );
    const json = (await res.json()) as {
      ok: boolean;
      saved: boolean;
      emailStatus: string;
    };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.saved).toBe(false);
    expect(json.emailStatus).toBe("skipped");
    expect(memory.leads).toHaveLength(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("saves the lead before sending a plain report email with no tracking pixels", async () => {
    const memory = createInMemoryLeadStore();
    const sendEmail = vi.fn(async () => {
      // Prove lead row exists at the moment email delivery runs.
      expect(memory.leads).toHaveLength(1);
      return { ok: true as const };
    });

    const res = await handleLeadPost(
      makeLeadRequest({
        reportId: "AbCdEf123456",
        email: "eng@acme.example",
        company: "Acme AI",
        role: "VP Engineering",
        spendBand: "10000_plus",
        wantsCall: true,
      }),
      makeDeps({ createStore: () => memory.store, sendEmail }),
    );
    const json = (await res.json()) as {
      ok: boolean;
      saved: boolean;
      emailStatus: string;
      reportUrl: string;
    };

    expect(res.status).toBe(200);
    expect(json.saved).toBe(true);
    expect(json.emailStatus).toBe("sent");
    expect(json.reportUrl).toBe("/r/AbCdEf123456");
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(memory.leads[0].emailSent).toBe(true);

    const report = optimizeWorkloadReport([HIGH_SAVINGS_WORKLOAD]);
    const preview = buildReportEmailContent({
      reportId: "AbCdEf123456",
      report,
      wantsCall: true,
      priceAlertOptIn: false,
      siteOrigin: "https://token-trim-beta.vercel.app",
    });
    expect(preview.text).toContain("https://token-trim-beta.vercel.app/r/AbCdEf123456");
    expect(preview.text).not.toMatch(/<img/i);
  });

  it("keeps the lead saved when the email provider fails", async () => {
    const memory = createInMemoryLeadStore();
    const sendEmail = vi.fn(async () => ({
      ok: false as const,
      reason: "Resend API returned HTTP 500.",
    }));

    const res = await handleLeadPost(
      makeLeadRequest({
        reportId: "AbCdEf123456",
        email: "founder@startup.example",
      }),
      makeDeps({ createStore: () => memory.store, sendEmail }),
    );
    const json = (await res.json()) as {
      ok: boolean;
      saved: boolean;
      emailStatus: string;
      reportUrl: string;
      message: string;
    };

    expect(res.status).toBe(200);
    expect(json.saved).toBe(true);
    expect(json.emailStatus).toBe("failed");
    expect(json.reportUrl).toBe("/r/AbCdEf123456");
    expect(json.message.toLowerCase()).toContain("could not be sent");
    expect(memory.leads).toHaveLength(1);
    expect(memory.leads[0].emailSent).toBe(false);
    // Failed sends must not consume the daily global email budget.
    expect(memory.getGlobalEmailCount()).toBe(0);
  });

  it("does not duplicate leads or resend email for duplicate (reportId, email) submissions", async () => {
    const memory = createInMemoryLeadStore();
    const sendEmail = vi.fn(async () => ({ ok: true as const }));
    const deps = makeDeps({ createStore: () => memory.store, sendEmail });

    const first = await handleLeadPost(
      makeLeadRequest({
        reportId: "AbCdEf123456",
        email: "repeat@company.example",
      }),
      deps,
    );
    const second = await handleLeadPost(
      makeLeadRequest({
        reportId: "AbCdEf123456",
        email: "REPEAT@company.example",
      }),
      deps,
    );
    const secondJson = (await second.json()) as {
      duplicate: boolean;
      emailStatus: string;
    };

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(secondJson.duplicate).toBe(true);
    expect(secondJson.emailStatus).toBe("duplicate_skipped");
    expect(memory.leads).toHaveLength(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("blocks excessive submissions per IP and per email address", async () => {
    const memory = createInMemoryLeadStore();
    const deps = makeDeps({ createStore: () => memory.store });

    for (let i = 0; i < MAX_LEAD_EMAIL_PER_DAY; i += 1) {
      const okRes = await handleLeadPost(
        makeLeadRequest(
          { reportId: "AbCdEf123456", email: "user@domain.example" },
          `198.51.100.${10 + i}`,
        ),
        deps,
      );
      expect(okRes.status).toBe(200);
    }

    const emailBlocked = await handleLeadPost(
      makeLeadRequest(
        { reportId: "AbCdEf123456", email: "user@domain.example" },
        "198.51.100.99",
      ),
      deps,
    );
    expect(emailBlocked.status).toBe(429);

    for (let i = 0; i < MAX_LEAD_IP_PER_10_MIN; i += 1) {
      const okIp = await handleLeadPost(
        makeLeadRequest(
          { reportId: "AbCdEf123456", email: `other${i}@domain.example` },
          "203.0.113.77",
        ),
        deps,
      );
      expect(okIp.status).toBe(200);
    }

    const ipBlocked = await handleLeadPost(
      makeLeadRequest(
        { reportId: "AbCdEf123456", email: "final@domain.example" },
        "203.0.113.77",
      ),
      deps,
    );
    expect(ipBlocked.status).toBe(429);
  });

  it("saves the lead and skips emailing when the 50/day global email cap is reached", async () => {
    const memory = createInMemoryLeadStore(MAX_GLOBAL_EMAILS_PER_DAY);
    const sendEmail = vi.fn();

    const res = await handleLeadPost(
      makeLeadRequest({
        reportId: "AbCdEf123456",
        email: "late@company.example",
      }),
      makeDeps({ createStore: () => memory.store, sendEmail }),
    );
    const json = (await res.json()) as {
      ok: boolean;
      saved: boolean;
      emailStatus: string;
      reportUrl: string;
    };

    expect(res.status).toBe(200);
    expect(json.saved).toBe(true);
    expect(json.emailStatus).toBe("cap_reached");
    expect(json.reportUrl).toBe("/r/AbCdEf123456");
    expect(memory.leads).toHaveLength(1);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
