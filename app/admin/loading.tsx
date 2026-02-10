// app/admin/loading.tsx

export const dynamic = "force-static";

function Pill() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
      <span className="h-1.5 w-10 rounded-full bg-white/15 animate-pulse" />
      <span className="h-1.5 w-24 rounded-full bg-white/10 animate-pulse" />
    </div>
  );
}

function CardSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="h-4 w-40 rounded-lg bg-white/10 animate-pulse" />
          <div className="h-3 w-64 rounded-lg bg-white/5 animate-pulse" />
        </div>
        <div className="h-8 w-20 rounded-xl bg-white/10 animate-pulse" />
      </div>

      <div className={`mt-4 grid grid-cols-3 gap-3 ${tall ? "min-h-[160px]" : "min-h-[96px]"}`}>
        <div className="rounded-xl bg-white/5 animate-pulse" />
        <div className="rounded-xl bg-white/5 animate-pulse" />
        <div className="rounded-xl bg-white/5 animate-pulse" />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <div className="h-8 w-24 rounded-xl bg-white/10 animate-pulse" />
        <div className="h-8 w-28 rounded-xl bg-white/10 animate-pulse" />
        <div className="h-8 w-20 rounded-xl bg-white/10 animate-pulse" />
      </div>
    </div>
  );
}

function TableRow() {
  return (
    <div className="grid grid-cols-12 items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
      <div className="col-span-3 flex items-center gap-2">
        <div className="h-2.5 w-2.5 rounded-full bg-white/20 animate-pulse" />
        <div className="h-3 w-24 rounded-lg bg-white/10 animate-pulse" />
      </div>
      <div className="col-span-3">
        <div className="h-3 w-32 rounded-lg bg-white/5 animate-pulse" />
      </div>
      <div className="col-span-2">
        <div className="h-3 w-16 rounded-lg bg-white/10 animate-pulse" />
      </div>
      <div className="col-span-2">
        <div className="h-3 w-20 rounded-lg bg-white/5 animate-pulse" />
      </div>
      <div className="col-span-2 flex justify-end gap-2">
        <div className="h-8 w-16 rounded-xl bg-white/10 animate-pulse" />
        <div className="h-8 w-16 rounded-xl bg-white/10 animate-pulse" />
      </div>
    </div>
  );
}

export default function AdminLoading() {
  return (
    <main className="min-h-screen w-full bg-black text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3">
            <Pill />
            <div className="space-y-2">
              <div className="h-8 w-72 rounded-2xl bg-white/10 animate-pulse" />
              <div className="h-4 w-[28rem] max-w-full rounded-xl bg-white/5 animate-pulse" />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="h-10 w-28 rounded-xl bg-white/10 animate-pulse" />
            <div className="h-10 w-32 rounded-xl bg-white/10 animate-pulse" />
            <div className="h-10 w-24 rounded-xl bg-white/10 animate-pulse" />
          </div>
        </div>

        {/* KPI bar */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="h-3 w-20 rounded-lg bg-white/5 animate-pulse" />
            <div className="mt-2 h-7 w-16 rounded-xl bg-white/10 animate-pulse" />
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="h-3 w-24 rounded-lg bg-white/5 animate-pulse" />
            <div className="mt-2 h-7 w-20 rounded-xl bg-white/10 animate-pulse" />
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="h-3 w-16 rounded-lg bg-white/5 animate-pulse" />
            <div className="mt-2 h-7 w-14 rounded-xl bg-white/10 animate-pulse" />
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="h-3 w-28 rounded-lg bg-white/5 animate-pulse" />
            <div className="mt-2 h-7 w-24 rounded-xl bg-white/10 animate-pulse" />
          </div>
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <CardSkeleton tall />
            <CardSkeleton />
          </div>

          {/* Right panel */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-32 rounded-lg bg-white/10 animate-pulse" />
                <div className="h-8 w-20 rounded-xl bg-white/10 animate-pulse" />
              </div>
              <div className="mt-4 space-y-2">
                <div className="h-10 rounded-xl bg-white/5 animate-pulse" />
                <div className="h-10 rounded-xl bg-white/5 animate-pulse" />
                <div className="h-10 rounded-xl bg-white/5 animate-pulse" />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="h-4 w-40 rounded-lg bg-white/10 animate-pulse" />
              <div className="mt-4 space-y-2">
                <TableRow />
                <TableRow />
                <TableRow />
                <TableRow />
              </div>
            </div>
          </div>
        </div>

        {/* Footer hint */}
        <div className="text-xs text-white/50">
          Caricamento pannello admin… (skeleton UI, nessun side-effect lato server)
        </div>
      </div>
    </main>
  );
}
