export default function PublicDispatchLoading() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-8 md:py-10">
        <div className="mb-6 flex items-center gap-3">
          <div className="h-11 w-11 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
            <div className="h-6 w-48 animate-pulse rounded bg-white/10" />
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
            <div className="h-6 w-56 animate-pulse rounded bg-white/10" />
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-black/10" />
              <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-black/10" />
              <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-black/10" />
              <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-black/10" />
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
            <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
            <div className="mt-4 h-4 w-full animate-pulse rounded bg-white/5" />
            <div className="mt-2 h-4 w-5/6 animate-pulse rounded bg-white/5" />
            <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-white/5" />
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
            <div className="h-5 w-48 animate-pulse rounded bg-white/10" />
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="h-12 animate-pulse rounded-2xl bg-white/5" />
              <div className="h-12 animate-pulse rounded-2xl bg-white/5" />
            </div>
            <div className="mt-4 h-32 animate-pulse rounded-2xl bg-white/5" />
          </div>
        </div>
      </div>
    </main>
  );
}