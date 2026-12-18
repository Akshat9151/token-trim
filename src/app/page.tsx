export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-24 text-zinc-900">
      <section className="w-full max-w-2xl">
        <p className="text-sm font-medium uppercase tracking-wider text-emerald-700">
          Meterline LLM Cost Optimizer
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-zinc-950 sm:text-5xl">
          TokenTrim
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-zinc-600">
          See what your LLM API workload costs today and how much you can save
          through model selection, prompt caching, and batch pricing.
        </p>
      </section>
    </main>
  );
}
