import Link from "next/link";

export default function ReportNotFound() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
          TokenTrim Public Report
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">
          Report not found
        </h1>
        <p className="mt-3 text-sm text-zinc-600">
          This report link is invalid or no longer available. You can run a fresh
          LLM cost breakdown in under a minute.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Run your own analysis
          </Link>
        </div>
      </div>
    </main>
  );
}
