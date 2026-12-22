import { TokenTrimWorkspace } from "@/components/TokenTrimWorkspace";

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-5xl space-y-12 px-4 py-10 sm:px-6 lg:py-14">
        <header className="border-b border-zinc-200 pb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            TokenTrim by Meterline
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            Cut your monthly LLM API bill without guessing.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-700">
            Compare six providers, prompt caching, batch discounts, and smart
            routing from verified December 2026 pricing, with no login required.
          </p>
          <div className="mt-5">
            <a
              href="#intake-heading"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Calculate your LLM savings
            </a>
          </div>
        </header>

        <TokenTrimWorkspace />

        <section
          aria-labelledby="social-proof-heading"
          className="below-fold-deferred rounded-xl border border-zinc-200 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="social-proof-heading"
              className="text-lg font-semibold text-zinc-950"
            >
              Example Engineering Impact
            </h2>
            <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-950">
              Mocked / Example Preview
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <blockquote className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-800">
              <p>
                &ldquo;We kept Opus on multi-step agent calls while moving ticket
                tagging off flagship — the breakdown showed every dollar
                separately.&rdquo;
              </p>
              <footer className="mt-2 text-xs font-medium text-zinc-600">
                Mocked Example: Head of Engineering, B2B Support SaaS
              </footer>
            </blockquote>
            <blockquote className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-800">
              <p>
                &ldquo;Flagging inferred token estimates before running the
                numbers stopped our finance lead from questioning the audit.&rdquo;
              </p>
              <footer className="mt-2 text-xs font-medium text-zinc-600">
                Mocked Example: Staff AI Engineer, Legal Workflow Platform
              </footer>
            </blockquote>
          </div>
        </section>

        <section
          aria-labelledby="faq-heading"
          className="below-fold-deferred space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-xs"
        >
          <h2 id="faq-heading" className="text-xl font-semibold text-zinc-950">
            Frequently Asked Questions
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <article className="space-y-1.5">
              <h3 className="text-sm font-semibold text-zinc-950">
                Is my data stored?
              </h3>
              <p className="text-sm leading-relaxed text-zinc-700">
                Draft workload inputs stay only in your browser&apos;s{" "}
                <code>localStorage</code> (<code>token-trim:workload-v1</code>).
                Plain-English intake text (up to 1,000 characters) goes
                server-side to Google Gemini (<code>gemini-3.5-flash-lite</code>)
                only when <code>AI_INTAKE_ENABLED</code> is turned on and is not
                stored by TokenTrim. Creating a shareable <code>/r/[id]</code>{" "}
                link saves only your workload parameters, server-recomputed cost
                snapshot, and pricing check date in Supabase{" "}
                <code>reports</code> with no email or company fields. If you
                submit the email form, your email and optional company, role,
                and spend band are stored privately in <code>leads</code> with
                Row Level Security enabled, while rate-limit tables store only
                salted SHA-256 hashes of IP addresses and emails.
              </p>
            </article>

            <article className="space-y-1.5">
              <h3 className="text-sm font-semibold text-zinc-950">
                How accurate is this?
              </h3>
              <p className="text-sm leading-relaxed text-zinc-700">
                Every input, output, cache, and batch rate comes from official
                provider documentation verified on 2026-12-18 and 2026-12-19 (
                <code>PRICING_SOURCES.md</code>). Heuristic assumptions are
                shown upfront: effective cache hit rates (90% at 500+
                requests/month, 60% at 100 to 499, 0% under 100), task-specific
                easy-query routing splits (20% to 70%), OpenAI short-context
                (&le;272K tokens) rates, DeepSeek peak-hour rates, and Anthropic
                5-minute cache writes. Your live provider invoice will still
                vary with prompt length distribution and error retries.
              </p>
            </article>

            <article className="space-y-1.5">
              <h3 className="text-sm font-semibold text-zinc-950">
                Do I need an API key or login to use TokenTrim?
              </h3>
              <p className="text-sm leading-relaxed text-zinc-700">
                No login or API key is required. You can edit workloads, test
                model downgrades, inspect caching and batch savings, and create
                read-only <code>/r/[id]</code> share links without logging in.
                Email is only requested optionally after you see your results.
              </p>
            </article>

            <article className="space-y-1.5">
              <h3 className="text-sm font-semibold text-zinc-950">
                Does the AI intake calculate my costs?
              </h3>
              <p className="text-sm leading-relaxed text-zinc-700">
                No. When enabled, <code>POST /api/intake</code> uses{" "}
                <code>gemini-3.5-flash-lite</code> (<code>temperature: 0</code>,
                Zod schema validation) solely to convert plain-English
                descriptions into structured fields and flags guessed values as
                &ldquo;Inferred&rdquo;. Zero cost math runs until you review and
                confirm those fields, and all final dollar figures come strictly
                from pure deterministic TypeScript functions.
              </p>
            </article>

            <article className="space-y-1.5 md:col-span-2">
              <h3 className="text-sm font-semibold text-zinc-950">
                What happens when AI intake or email limits are hit?
              </h3>
              <p className="text-sm leading-relaxed text-zinc-700">
                <code>POST /api/intake</code> enforces a 1,000-character input
                cap, hashed-IP quotas (5 per 10 minutes, 20 per day), and a
                $2.00/day app spend cap; if capped or turned off, the manual
                calculator continues working in full. <code>POST /api/leads</code>{" "}
                enforces a honeypot, hashed IP/email limits, and a 50 emails per
                UTC day global cap; if the email cap is reached or delivery
                fails, your report still saves and the <code>/r/[id]</code> link
                stays visible on screen.
              </p>
            </article>
          </div>
        </section>
      </div>
    </main>
  );
}
