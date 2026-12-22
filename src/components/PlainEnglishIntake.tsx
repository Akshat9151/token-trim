"use client";

import { useRef, useState } from "react";
import type { IntakeApiError, IntakeApiSuccess } from "@/app/api/intake/route";
import {
  MAX_AVG_INPUT_TOKENS,
  MAX_AVG_OUTPUT_TOKENS,
  MAX_INTAKE_DESCRIPTION_LENGTH,
  MAX_REQUESTS_PER_MONTH,
  type FieldSource,
  type IntakeLine,
} from "@/lib/intake/constants";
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

interface PlainEnglishIntakeProps {
  onReviewActiveChange: (isReviewing: boolean) => void;
  onConfirmLines: (lines: readonly WorkloadLine[]) => void;
  onFallbackToManual: () => void;
}

const PDF_EXAMPLE_DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const FIELD_INPUT_CLASS =
  "mt-1 w-full min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

function SourceBadge({ source }: { source: FieldSource }) {
  if (source === "inferred") {
    return (
      <span className="ml-1.5 inline-flex items-center rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
        Inferred
      </span>
    );
  }
  return (
    <span className="ml-1.5 inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">
      Stated
    </span>
  );
}

function clampPositiveInt(raw: string, max: number): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.min(max, parsed);
}

function clampSharePercent(raw: string): number {
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return Math.min(1, parsed / 100);
}

export function PlainEnglishIntake({
  onReviewActiveChange,
  onConfirmLines,
  onFallbackToManual,
}: PlainEnglishIntakeProps) {
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{
    code: string;
    message: string;
  } | null>(null);
  const [reviewLines, setReviewLines] = useState<IntakeLine[] | null>(null);
  const [reviewValidationError, setReviewValidationError] = useState<
    string | null
  >(null);

  const reviewHeadingRef = useRef<HTMLHeadingElement>(null);

  const closeReview = () => {
    setReviewLines(null);
    setReviewValidationError(null);
    onReviewActiveChange(false);
  };

  const handleAnalyze = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = description.trim();
    if (!trimmed) {
      setErrorState({
        code: "invalid_request",
        message: "Please enter a short description of your LLM workload first.",
      });
      return;
    }

    setIsLoading(true);
    setErrorState(null);
    setStatusMessage("Analyzing your workload description...");

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });

      const payload = (await response.json()) as
        | IntakeApiSuccess
        | IntakeApiError;

      if (!response.ok || !payload.ok) {
        const errPayload = !payload.ok
          ? payload
          : {
              code: "provider_error",
              message:
                "Could not parse workload automatically. Please use the manual form below.",
            };
        setErrorState({
          code: errPayload.code,
          message: errPayload.message,
        });
        setStatusMessage(null);
        closeReview();
        return;
      }

      setReviewLines(payload.data.lines);
      setReviewValidationError(null);
      setStatusMessage(
        `Extracted ${payload.data.lines.length} workload line${
          payload.data.lines.length === 1 ? "" : "s"
        }. Review inferred values below before calculating costs.`,
      );
      onReviewActiveChange(true);
      requestAnimationFrame(() => reviewHeadingRef.current?.focus());
    } catch {
      setErrorState({
        code: "network_error",
        message:
          "Network error calling AI intake. You can still configure your workload manually below.",
      });
      setStatusMessage(null);
      closeReview();
    } finally {
      setIsLoading(false);
    }
  };

  const updateReviewLine = (index: number, next: IntakeLine) => {
    setReviewLines((prev) =>
      prev ? prev.map((item, i) => (i === index ? next : item)) : prev,
    );
    setReviewValidationError(null);
  };

  const handleConfirmReview = () => {
    if (!reviewLines || reviewLines.length === 0) {
      return;
    }

    const missingModelIndex = reviewLines.findIndex(
      (line) => line.provider === null || line.modelId === null,
    );
    if (missingModelIndex !== -1) {
      setReviewValidationError(
        `Line ${missingModelIndex + 1} (${reviewLines[missingModelIndex].label}) needs a provider and catalog model selected before calculating costs.`,
      );
      const selectEl = document.getElementById(
        `review-${missingModelIndex}-model`,
      );
      selectEl?.focus();
      return;
    }

    const converted: WorkloadLine[] = reviewLines.map((line, idx) => ({
      id: `intake-${Date.now()}-${idx}`,
      label: line.label,
      provider: line.provider as Provider,
      modelId: line.modelId as string,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare,
      batchableShare: line.batchableShare,
    }));

    setReviewLines(null);
    setReviewValidationError(null);
    setStatusMessage("Workload confirmed and applied to calculator.");
    onReviewActiveChange(false);
    onConfirmLines(converted);
  };

  const remainingChars = MAX_INTAKE_DESCRIPTION_LENGTH - description.length;

  return (
    <section
      aria-labelledby="intake-heading"
      className="rounded-xl border border-emerald-200 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="intake-heading"
            className="text-lg font-semibold tracking-tight text-zinc-950"
          >
            Describe Your Workload in Plain English
          </h2>
          <p id="intake-help" className="mt-0.5 text-xs text-zinc-600">
            Optional AI parser extracts models, traffic, and caching assumptions
            for your review before any cost runs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDescription(PDF_EXAMPLE_DESCRIPTION);
            setErrorState(null);
          }}
          className="min-h-[40px] rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          Use example
        </button>
      </div>

      <form onSubmit={handleAnalyze} className="mt-4 space-y-3" noValidate>
        <div>
          <label
            htmlFor="intake-description"
            className="block text-xs font-medium text-zinc-800"
          >
            Describe your workload in your own words
          </label>
          <textarea
            id="intake-description"
            name="description"
            rows={3}
            maxLength={MAX_INTAKE_DESCRIPTION_LENGTH}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errorState) {
                setErrorState(null);
              }
            }}
            aria-describedby="intake-help intake-counter"
            placeholder={PDF_EXAMPLE_DESCRIPTION}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white p-3 text-sm text-zinc-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span id="intake-counter" className="tabular-nums">
              {description.length} / {MAX_INTAKE_DESCRIPTION_LENGTH} characters (
              {remainingChars} remaining)
            </span>
            <span>No data is persisted to the server during parsing.</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isLoading || description.trim().length === 0}
            className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            {isLoading ? "Extracting fields..." : "Fill form with AI"}
          </button>
          <button
            type="button"
            onClick={onFallbackToManual}
            className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Enter manually below
          </button>
        </div>
      </form>

      <div aria-live="polite" className="mt-3">
        {statusMessage && (
          <p
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900"
          >
            {statusMessage}
          </p>
        )}
        {errorState && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-950"
          >
            <p className="font-semibold">
              Manual fallback active ({errorState.code})
            </p>
            <p className="mt-0.5">{errorState.message}</p>
          </div>
        )}
      </div>

      {reviewLines && (
        <div
          aria-labelledby="review-heading"
          className="mt-5 space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-3">
            <div>
              <h3
                id="review-heading"
                ref={reviewHeadingRef}
                tabIndex={-1}
                className="text-base font-semibold text-zinc-950 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                Review Extracted Fields Before Calculating Costs
              </h3>
              <p className="mt-0.5 text-xs text-zinc-700">
                Fields marked <strong>Inferred</strong> were estimated from your
                prompt. Edit any value and press Confirm to calculate savings.
              </p>
            </div>
            <button
              type="button"
              onClick={closeReview}
              className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100"
            >
              Discard draft
            </button>
          </div>

          {reviewValidationError && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-900"
            >
              {reviewValidationError}
            </p>
          )}

          {reviewLines.map((line, index) => {
            const activeProvider: Provider = line.provider ?? "openai";
            const providerModels = getModelsByProvider(activeProvider);
            return (
              <fieldset
                key={`review-line-${index}`}
                className="rounded-lg border border-zinc-200 bg-white p-4"
              >
                <legend className="px-1 text-xs font-semibold text-zinc-900">
                  Extracted Line {index + 1}
                </legend>

                {line.modelId === null && (
                  <p className="mb-3 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-950">
                    The model mentioned in your text does not match an exact
                    catalog ID. Choose a verified model below before confirming.
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`review-${index}-label`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Workload name
                    </label>
                    <input
                      id={`review-${index}-label`}
                      type="text"
                      maxLength={80}
                      value={line.label}
                      onChange={(e) =>
                        updateReviewLine(index, {
                          ...line,
                          label: e.target.value,
                        })
                      }
                      className={FIELD_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`review-${index}-provider`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Provider
                      <SourceBadge source={line.sources.provider} />
                    </label>
                    <select
                      id={`review-${index}-provider`}
                      value={line.provider ?? ""}
                      onChange={(e) => {
                        const nextProvider = e.target.value as Provider;
                        const firstModel =
                          getModelsByProvider(nextProvider)[0]?.modelId ?? null;
                        updateReviewLine(index, {
                          ...line,
                          provider: nextProvider,
                          modelId: firstModel,
                          sources: {
                            ...line.sources,
                            provider: "stated",
                            modelId: firstModel ? "inferred" : "inferred",
                          },
                        });
                      }}
                      className={FIELD_INPUT_CLASS}
                    >
                      <option value="" disabled>
                        Select provider
                      </option>
                      {PROVIDER_ORDER.map((provider) => (
                        <option key={provider} value={provider}>
                          {PROVIDER_LABELS[provider]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`review-${index}-model`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Current model
                      <SourceBadge source={line.sources.modelId} />
                    </label>
                    <select
                      id={`review-${index}-model`}
                      value={line.modelId ?? ""}
                      onChange={(e) =>
                        updateReviewLine(index, {
                          ...line,
                          provider: activeProvider,
                          modelId: e.target.value || null,
                          sources: {
                            ...line.sources,
                            modelId: "stated",
                          },
                        })
                      }
                      className={FIELD_INPUT_CLASS}
                    >
                      <option value="" disabled>
                        Select verified model...
                      </option>
                      {providerModels.map((model) => (
                        <option key={model.modelId} value={model.modelId}>
                          {model.displayName} ({model.tier} - ${model.inputPer1M}/
                          ${model.outputPer1M})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`review-${index}-requests`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Requests / month
                      <SourceBadge source={line.sources.requestsPerMonth} />
                    </label>
                    <input
                      id={`review-${index}-requests`}
                      type="number"
                      min={1}
                      max={MAX_REQUESTS_PER_MONTH}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateReviewLine(index, {
                          ...line,
                          requestsPerMonth: clampPositiveInt(
                            e.target.value,
                            MAX_REQUESTS_PER_MONTH,
                          ),
                          sources: {
                            ...line.sources,
                            requestsPerMonth: "stated",
                          },
                        })
                      }
                      className={`${FIELD_INPUT_CLASS} tabular-nums`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`review-${index}-input`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Avg input tokens
                      <SourceBadge source={line.sources.avgInputTokens} />
                    </label>
                    <input
                      id={`review-${index}-input`}
                      type="number"
                      min={1}
                      max={MAX_AVG_INPUT_TOKENS}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateReviewLine(index, {
                          ...line,
                          avgInputTokens: clampPositiveInt(
                            e.target.value,
                            MAX_AVG_INPUT_TOKENS,
                          ),
                          sources: {
                            ...line.sources,
                            avgInputTokens: "stated",
                          },
                        })
                      }
                      className={`${FIELD_INPUT_CLASS} tabular-nums`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`review-${index}-output`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Avg output tokens
                      <SourceBadge source={line.sources.avgOutputTokens} />
                    </label>
                    <input
                      id={`review-${index}-output`}
                      type="number"
                      min={1}
                      max={MAX_AVG_OUTPUT_TOKENS}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateReviewLine(index, {
                          ...line,
                          avgOutputTokens: clampPositiveInt(
                            e.target.value,
                            MAX_AVG_OUTPUT_TOKENS,
                          ),
                          sources: {
                            ...line.sources,
                            avgOutputTokens: "stated",
                          },
                        })
                      }
                      className={`${FIELD_INPUT_CLASS} tabular-nums`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`review-${index}-task`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Task type
                      <SourceBadge source={line.sources.taskType} />
                    </label>
                    <select
                      id={`review-${index}-task`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateReviewLine(index, {
                          ...line,
                          taskType: e.target.value as TaskType,
                          sources: {
                            ...line.sources,
                            taskType: "stated",
                          },
                        })
                      }
                      className={FIELD_INPUT_CLASS}
                    >
                      {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map(
                        (task) => (
                          <option key={task} value={task}>
                            {TASK_TYPE_LABELS[task]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`review-${index}-quality`}
                      className="block text-xs font-medium text-zinc-700"
                    >
                      Quality tier
                      <SourceBadge source={line.sources.qualityRequirement} />
                    </label>
                    <select
                      id={`review-${index}-quality`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateReviewLine(index, {
                          ...line,
                          qualityRequirement:
                            e.target.value as QualityRequirement,
                          sources: {
                            ...line.sources,
                            qualityRequirement: "stated",
                          },
                        })
                      }
                      className={FIELD_INPUT_CLASS}
                    >
                      {(
                        Object.keys(
                          QUALITY_REQUIREMENT_LABELS,
                        ) as QualityRequirement[]
                      ).map((req) => (
                        <option key={req} value={req}>
                          {QUALITY_REQUIREMENT_LABELS[req]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor={`review-${index}-prefix`}
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Prefix %
                        <SourceBadge source={line.sources.repeatedPrefixShare} />
                      </label>
                      <input
                        id={`review-${index}-prefix`}
                        type="number"
                        min={0}
                        max={100}
                        value={Math.round(line.repeatedPrefixShare * 100)}
                        onChange={(e) =>
                          updateReviewLine(index, {
                            ...line,
                            repeatedPrefixShare: clampSharePercent(
                              e.target.value,
                            ),
                            sources: {
                              ...line.sources,
                              repeatedPrefixShare: "stated",
                            },
                          })
                        }
                        className={`${FIELD_INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`review-${index}-batch`}
                        className="block text-xs font-medium text-zinc-700"
                      >
                        Batch %
                        <SourceBadge source={line.sources.batchableShare} />
                      </label>
                      <input
                        id={`review-${index}-batch`}
                        type="number"
                        min={0}
                        max={100}
                        value={Math.round(line.batchableShare * 100)}
                        onChange={(e) =>
                          updateReviewLine(index, {
                            ...line,
                            batchableShare: clampSharePercent(e.target.value),
                            sources: {
                              ...line.sources,
                              batchableShare: "stated",
                            },
                          })
                        }
                        className={`${FIELD_INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                  </div>
                </div>
              </fieldset>
            );
          })}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={closeReview}
              className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReview}
              className="min-h-[44px] rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Confirm &amp; calculate costs
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
