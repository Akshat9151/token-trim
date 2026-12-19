"use client";

import { getModelsByProvider } from "@/lib/pricing/models";
import {
  PROVIDER_LABELS,
  PROVIDER_ORDER,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
  type Provider,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/types";

interface WorkloadLineEditorProps {
  line: WorkloadLine;
  index: number;
  canRemove: boolean;
  onChange: (updated: WorkloadLine) => void;
  onRemove: (id: string) => void;
}

const INPUT_CLASS =
  "mt-1 w-full min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

function parseNonNegativeInt(raw: string): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return parsed;
}

export function WorkloadLineEditor({
  line,
  index,
  canRemove,
  onChange,
  onRemove,
}: WorkloadLineEditorProps) {
  const providerModels = getModelsByProvider(line.provider);

  const handleProviderChange = (nextProvider: Provider) => {
    const modelsForProvider = getModelsByProvider(nextProvider);
    const defaultModel = modelsForProvider[0];
    onChange({
      ...line,
      provider: nextProvider,
      modelId: defaultModel ? defaultModel.modelId : line.modelId,
    });
  };

  return (
    <fieldset className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5">
      <legend className="px-1.5 text-sm font-semibold text-zinc-900">
        Workload Line {index + 1}
      </legend>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
        <div className="min-w-0 flex-1">
          <label
            htmlFor={`${line.id}-label`}
            className="block text-xs font-medium text-zinc-700"
          >
            Workload name
          </label>
          <input
            id={`${line.id}-label`}
            name={`${line.id}-label`}
            type="text"
            maxLength={80}
            value={line.label}
            onChange={(e) => onChange({ ...line, label: e.target.value })}
            placeholder="e.g. Support assistant"
            className={INPUT_CLASS}
          />
        </div>
        {canRemove && (
          <button
            type="button"
            onClick={() => onRemove(line.id)}
            aria-label={`Remove workload line ${index + 1}: ${line.label || "untitled"}`}
            className="mt-5 min-h-[44px] rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Remove line
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor={`${line.id}-provider`}
            className="block text-xs font-medium text-zinc-700"
          >
            Current provider
          </label>
          <select
            id={`${line.id}-provider`}
            name={`${line.id}-provider`}
            value={line.provider}
            onChange={(e) => handleProviderChange(e.target.value as Provider)}
            className={INPUT_CLASS}
          >
            {PROVIDER_ORDER.map((provider) => (
              <option key={provider} value={provider}>
                {PROVIDER_LABELS[provider]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${line.id}-model`}
            className="block text-xs font-medium text-zinc-700"
          >
            Current model
          </label>
          <select
            id={`${line.id}-model`}
            name={`${line.id}-model`}
            value={line.modelId}
            onChange={(e) => onChange({ ...line, modelId: e.target.value })}
            className={INPUT_CLASS}
          >
            {providerModels.map((model) => (
              <option key={model.modelId} value={model.modelId}>
                {model.displayName} ({model.tier} - ${model.inputPer1M}/$
                {model.outputPer1M})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${line.id}-task`}
            className="block text-xs font-medium text-zinc-700"
          >
            Task type
          </label>
          <select
            id={`${line.id}-task`}
            name={`${line.id}-task`}
            value={line.taskType}
            onChange={(e) =>
              onChange({ ...line, taskType: e.target.value as TaskType })
            }
            className={INPUT_CLASS}
          >
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((task) => (
              <option key={task} value={task}>
                {TASK_TYPE_LABELS[task]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`${line.id}-requests`}
            className="block text-xs font-medium text-zinc-700"
          >
            Requests per month
          </label>
          <input
            id={`${line.id}-requests`}
            name={`${line.id}-requests`}
            type="number"
            min={0}
            step={1000}
            value={line.requestsPerMonth}
            onChange={(e) =>
              onChange({
                ...line,
                requestsPerMonth: parseNonNegativeInt(e.target.value),
              })
            }
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label
            htmlFor={`${line.id}-input-tokens`}
            className="block text-xs font-medium text-zinc-700"
          >
            Avg input tokens / request
          </label>
          <input
            id={`${line.id}-input-tokens`}
            name={`${line.id}-input-tokens`}
            type="number"
            min={0}
            step={50}
            value={line.avgInputTokens}
            onChange={(e) =>
              onChange({
                ...line,
                avgInputTokens: parseNonNegativeInt(e.target.value),
              })
            }
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label
            htmlFor={`${line.id}-output-tokens`}
            className="block text-xs font-medium text-zinc-700"
          >
            Avg output tokens / request
          </label>
          <input
            id={`${line.id}-output-tokens`}
            name={`${line.id}-output-tokens`}
            type="number"
            min={0}
            step={50}
            value={line.avgOutputTokens}
            onChange={(e) =>
              onChange({
                ...line,
                avgOutputTokens: parseNonNegativeInt(e.target.value),
              })
            }
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor={`${line.id}-quality`}
            className="block text-xs font-medium text-zinc-700"
          >
            Quality requirement
          </label>
          <select
            id={`${line.id}-quality`}
            name={`${line.id}-quality`}
            value={line.qualityRequirement}
            onChange={(e) =>
              onChange({
                ...line,
                qualityRequirement: e.target.value as QualityRequirement,
              })
            }
            className={INPUT_CLASS}
          >
            {(
              Object.keys(QUALITY_REQUIREMENT_LABELS) as QualityRequirement[]
            ).map((req) => (
              <option key={req} value={req}>
                {QUALITY_REQUIREMENT_LABELS[req]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor={`${line.id}-prefix`}
              className="text-xs font-medium text-zinc-700"
            >
              Repeated prompt prefix
            </label>
            <span className="font-mono text-xs font-semibold text-zinc-900 tabular-nums">
              {Math.round(line.repeatedPrefixShare * 100)}%
            </span>
          </div>
          <input
            id={`${line.id}-prefix`}
            name={`${line.id}-prefix`}
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(line.repeatedPrefixShare * 100)}
            onChange={(e) =>
              onChange({
                ...line,
                repeatedPrefixShare: Number(e.target.value) / 100,
              })
            }
            aria-describedby={`${line.id}-prefix-hint`}
            className="mt-3 h-2 w-full cursor-pointer accent-emerald-700"
          />
          <p id={`${line.id}-prefix-hint`} className="mt-1 text-xs text-zinc-500">
            System prompt or shared docs reused across calls.
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor={`${line.id}-batch`}
              className="text-xs font-medium text-zinc-700"
            >
              Can wait up to 24h (batch)
            </label>
            <span className="font-mono text-xs font-semibold text-zinc-900 tabular-nums">
              {Math.round(line.batchableShare * 100)}%
            </span>
          </div>
          <input
            id={`${line.id}-batch`}
            name={`${line.id}-batch`}
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(line.batchableShare * 100)}
            onChange={(e) =>
              onChange({
                ...line,
                batchableShare: Number(e.target.value) / 100,
              })
            }
            aria-describedby={`${line.id}-batch-hint`}
            className="mt-3 h-2 w-full cursor-pointer accent-emerald-700"
          />
          <p id={`${line.id}-batch-hint`} className="mt-1 text-xs text-zinc-500">
            Offline jobs eligible for 24-hour async batch APIs.
          </p>
        </div>
      </div>
    </fieldset>
  );
}
