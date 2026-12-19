import type { WorkloadLine } from "@/lib/types";

export interface WorkloadPreset {
  id: string;
  name: string;
  description: string;
  lines: readonly WorkloadLine[];
}

export const WORKLOAD_PRESETS: readonly WorkloadPreset[] = [
  {
    id: "support-and-tagger",
    name: "Support Bot + Nightly Tagger",
    description: "40k support chats on GPT-6.3 Astra + 200k nightly tags on Claude Fable 5.2",
    lines: [
      {
        id: "preset-support-bot",
        label: "Customer support bot",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.65,
        batchableShare: 0.1,
      },
      {
        id: "preset-ticket-tagger",
        label: "Nightly ticket classifier",
        provider: "anthropic",
        modelId: "claude-fable-5-2",
        requestsPerMonth: 200_000,
        avgInputTokens: 900,
        avgOutputTokens: 80,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.5,
        batchableShare: 1.0,
      },
    ],
  },
  {
    id: "rag-and-code",
    name: "RAG + Code Review",
    description: "Mid-scale internal RAG on Gemini 4 Carbon and PR helper on GPT-6.2 Sol",
    lines: [
      {
        id: "preset-rag",
        label: "Internal docs RAG",
        provider: "google",
        modelId: "gemini-4-carbon",
        requestsPerMonth: 15_000,
        avgInputTokens: 4_000,
        avgOutputTokens: 500,
        taskType: "rag_qa",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.7,
        batchableShare: 0,
      },
      {
        id: "preset-code",
        label: "PR diff reviewer",
        provider: "openai",
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 8_000,
        avgInputTokens: 3_500,
        avgOutputTokens: 600,
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.4,
        batchableShare: 0.5,
      },
    ],
  },
  {
    id: "lean-app",
    name: "Already-Efficient App",
    description: "Low-cost Mistral 5 Nano setup under $50/month savings threshold",
    lines: [
      {
        id: "preset-lean",
        label: "Lightweight classifier",
        provider: "mistral",
        modelId: "mistral-5-nano",
        requestsPerMonth: 25_000,
        avgInputTokens: 600,
        avgOutputTokens: 100,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.4,
        batchableShare: 0.5,
      },
    ],
  },
];

export const DEFAULT_WORKLOAD_LINES: readonly WorkloadLine[] =
  WORKLOAD_PRESETS[0].lines;

export function createEmptyWorkloadLine(index: number): WorkloadLine {
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workload line ${index}`,
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 10_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 250,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.3,
    batchableShare: 0,
  };
}
