"use client";

import { useState } from "react";

interface ShareLinkActionsProps {
  reportPath: string;
}

export function ShareLinkActions({ reportPath }: ShareLinkActionsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const fullUrl =
        typeof window !== "undefined"
          ? new URL(reportPath, window.location.origin).toString()
          : reportPath;
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handleCopy}
        className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      >
        Copy report link
      </button>
      <a
        href={reportPath}
        className="inline-flex min-h-[44px] items-center rounded-lg border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      >
        Open public link
      </a>
      <span role="status" aria-live="polite" className="text-xs font-medium text-emerald-800">
        {copied ? "Public link copied to clipboard." : ""}
      </span>
    </div>
  );
}
