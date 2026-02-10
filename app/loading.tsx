// app/loading.tsx

export const dynamic = "force-static";

export default function Loading() {
  return (
    <main className="min-h-[60vh] w-full bg-black text-white">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
          <span className="h-1.5 w-10 rounded-full bg-white/15 animate-pulse" />
          <span className="h-1.5 w-24 rounded-full bg-white/10 animate-pulse" />
        </div>

        <div className="space-y-3">
          <div className="h-8 w-2/3 rounded-xl bg-white/10 animate-pulse" />
          <div className="h-4 w-full rounded-lg bg-white/5 animate-pulse" />
          <div className="h-4 w-5/6 rounded-lg bg-white/5 animate-pulse" />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="h-24 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
          <div className="h-24 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
          <div className="h-24 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
          <div className="h-24 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
        </div>

        <div className="mt-6 h-10 w-40 rounded-xl bg-white/10 animate-pulse" />
      </div>
    </main>
  );
}
