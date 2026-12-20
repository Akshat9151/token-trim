import { describe, expect, it } from "vitest";
import {
  IntakeRequestSchema,
  MAX_INTAKE_DESCRIPTION_LENGTH,
  parseIntakeModelOutput,
} from "@/lib/intake/schema";

const VALID_SAMPLE = {
  lines: [
    {
      label: "Support assistant",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 300,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchableShare: 0.1,
      sources: {
        provider: "stated",
        modelId: "stated",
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
};

describe("intake schema and parsing", () => {
  it("parses valid JSON into structured lines with stated/inferred flags", () => {
    const result = parseIntakeModelOutput(JSON.stringify(VALID_SAMPLE));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.lines).toHaveLength(1);
      expect(result.data.lines[0].modelId).toBe("gpt-6.3-astra");
      expect(result.data.lines[0].sources.avgInputTokens).toBe("inferred");
      expect(result.data.lines[0].sources.requestsPerMonth).toBe("stated");
    }
  });

  it("strips markdown code fences and surrounding prose before validating", () => {
    const wrapped = [
      "Here is your extracted JSON:",
      "```json",
      JSON.stringify(VALID_SAMPLE, null, 2),
      "```",
      "Let me know if you want changes.",
    ].join("\n");

    const result = parseIntakeModelOutput(wrapped);
    expect(result.ok).toBe(true);
  });

  it("maps unknown legacy models to null and marks modelId as inferred", () => {
    const unknownModelPayload = {
      lines: [
        {
          ...VALID_SAMPLE.lines[0],
          modelId: "gpt-4o-legacy",
        },
      ],
    };

    const result = parseIntakeModelOutput(JSON.stringify(unknownModelPayload));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.lines[0].provider).toBe("openai");
      expect(result.data.lines[0].modelId).toBeNull();
      expect(result.data.lines[0].sources.modelId).toBe("inferred");
    }
  });

  it("rejects negative or out-of-range numeric values", () => {
    const badNumbers = {
      lines: [
        {
          ...VALID_SAMPLE.lines[0],
          requestsPerMonth: -500,
          repeatedPrefixShare: 1.5,
        },
      ],
    };

    const result = parseIntakeModelOutput(JSON.stringify(badNumbers));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("schema_validation_failed");
    }
  });

  it("rejects unknown taskType or qualityRequirement enum values", () => {
    const badEnum = {
      lines: [
        {
          ...VALID_SAMPLE.lines[0],
          taskType: "video_generation",
        },
      ],
    };

    const result = parseIntakeModelOutput(JSON.stringify(badEnum));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("schema_validation_failed");
    }
  });

  it("returns invalid_json on malformed output", () => {
    const result = parseIntakeModelOutput("Sorry, I cannot help with that.");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("invalid_json");
    }
  });

  it("rejects intake descriptions exceeding 1000 characters", () => {
    const tooLong = "a".repeat(MAX_INTAKE_DESCRIPTION_LENGTH + 1);
    const parsed = IntakeRequestSchema.safeParse({ description: tooLong });
    expect(parsed.success).toBe(false);
  });
});
