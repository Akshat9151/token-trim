"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CostResultsPanel } from "@/components/CostResultsPanel";
import { PlainEnglishIntake } from "@/components/PlainEnglishIntake";
import { WorkloadLineEditor } from "@/components/WorkloadLineEditor";
import { optimizeWorkloadReport } from "@/lib/engine/optimizeWorkload";

const SaveAndShareSection = dynamic(
  () =>
    import("@/components/SaveAndShareSection").then(
      (mod) => mod.SaveAndShareSection,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="min-h-[280px] rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-500 shadow-xs"
      >
        Loading share and email options...
      </div>
    ),
  },
);
import { findModelById } from "@/lib/pricing/models";
import {
  createEmptyWorkloadLine,
  DEFAULT_WORKLOAD_LINES,
  WORKLOAD_PRESETS,
} from "@/lib/pricing/presets";
import type { WorkloadLine } from "@/lib/types";

const STORAGE_KEY = "token-trim:workload-v1";
const DEFAULT_JSON = JSON.stringify(DEFAULT_WORKLOAD_LINES);
const listeners = new Set<() => void>();

function subscribeStorage(callback: () => void): () => void {
  listeners.add(callback);
  const handleWindowStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleWindowStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleWindowStorage);
    }
  };
}

function getStorageSnapshot(): string {
  if (typeof window === "undefined") {
    return DEFAULT_JSON;
  }
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? DEFAULT_JSON;
  } catch {
    return DEFAULT_JSON;
  }
}

function getServerSnapshot(): string {
  return DEFAULT_JSON;
}

function saveWorkloadLines(nextLines: readonly WorkloadLine[]): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextLines));
    } catch {
      // Ignore storage quota / private-browsing write errors gracefully.
    }
  }
  listeners.forEach((listener) => listener());
}

function parseStoredLines(rawJson: string): readonly WorkloadLine[] {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_WORKLOAD_LINES;
    }
    const valid = parsed.filter((item): item is WorkloadLine => {
      if (typeof item !== "object" || item === null) {
        return false;
      }
      const candidate = item as Partial<WorkloadLine>;
      return (
        typeof candidate.id === "string" &&
        typeof candidate.provider === "string" &&
        typeof candidate.modelId === "string" &&
        findModelById(candidate.modelId, candidate.provider) !== undefined &&
        typeof candidate.requestsPerMonth === "number" &&
        typeof candidate.avgInputTokens === "number" &&
        typeof candidate.avgOutputTokens === "number"
      );
    });
    return valid.length > 0 ? valid : DEFAULT_WORKLOAD_LINES;
  } catch {
    return DEFAULT_WORKLOAD_LINES;
  }
}

export function TokenTrimWorkspace() {
  const [isReviewingIntake, setIsReviewingIntake] = useState(false);
  const manualHeadingRef = useRef<HTMLHeadingElement>(null);

  const rawJson = useSyncExternalStore(
    subscribeStorage,
    getStorageSnapshot,
    getServerSnapshot,
  );

  const lines = useMemo(() => parseStoredLines(rawJson), [rawJson]);
  const report = useMemo(() => optimizeWorkloadReport(lines), [lines]);

  const handleUpdateLine = (updated: WorkloadLine) => {
    saveWorkloadLines(
      lines.map((item) => (item.id === updated.id ? updated : item)),
    );
  };

  const handleRemoveLine = (id: string) => {
    if (lines.length <= 1) {
      return;
    }
    saveWorkloadLines(lines.filter((item) => item.id !== id));
  };

  const handleAddLine = () => {
    saveWorkloadLines([...lines, createEmptyWorkloadLine(lines.length + 1)]);
  };

  const handleFocusManual = () => {
    manualHeadingRef.current?.scrollIntoView({ behavior: "smooth" });
    manualHeadingRef.current?.focus();
  };

  return (
    <div className="space-y-8">
      <PlainEnglishIntake
        onReviewActiveChange={setIsReviewingIntake}
        onConfirmLines={(confirmed) => saveWorkloadLines(confirmed)}
        onFallbackToManual={handleFocusManual}
      />

      {!isReviewingIntake ? (
        <>
          <section aria-labelledby="workload-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="workload-heading"
                  ref={manualHeadingRef}
                  tabIndex={-1}
                  className="text-xl font-semibold tracking-tight text-zinc-950 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  Manual Workload Form
                </h2>
                <p className="text-xs text-zinc-600">
                  Changes save automatically in your browser across page
                  reloads.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {WORKLOAD_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => saveWorkloadLines(preset.lines)}
                    className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {lines.map((line, idx) => (
                <WorkloadLineEditor
                  key={line.id}
                  line={line}
                  index={idx}
                  canRemove={lines.length > 1}
                  onChange={handleUpdateLine}
                  onRemove={handleRemoveLine}
                />
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={handleAddLine}
                className="min-h-[44px] rounded-lg border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Add workload line
              </button>
            </div>
          </section>

          <CostResultsPanel report={report} />

          <SaveAndShareSection lines={lines} report={report} />
        </>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-700">
          Cost calculation is paused while you review the extracted fields
          above. Confirm or discard the extracted draft to view your breakdown.
        </div>
      )}
    </div>
  );
}
