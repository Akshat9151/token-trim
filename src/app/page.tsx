import { TokenTrimWorkspace } from "@/components/TokenTrimWorkspace";

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <header className="mb-8 border-b border-zinc-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Meterline LLM Cost Optimizer
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            TokenTrim
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
            Calculate your exact monthly LLM API bill across six providers and
            see realistic savings from model downgrades, prompt caching, batch
            pricing, and smart routing.
          </p>
        </header>

        <TokenTrimWorkspace />
      </div>
    </main>
  );
}
