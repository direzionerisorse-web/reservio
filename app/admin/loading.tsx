// app/admin/loading.tsx

export const dynamic = 'force-static'

function Row() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
      <div className="h-2.5 w-2.5 rounded-full bg-white/20 animate-pulse" />
      <div className="h-3 w-28 rounded-lg bg-white/10 animate-pulse" />
      <div className="ml-auto h-3 w-10 rounded-lg bg-white/5 animate-pulse" />
    </div>
  )
}

function Card({ tall = false }: { tall?: boolean }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="h-4 w-44 rounded-lg bg-white/10 animate-pulse" />
          <div className="h-3 w-72 max-w-full rounded-lg bg-white/5 animate-pulse" />
        </div>
        <div className="h-8 w-20 rounded-xl bg-white/10 animate-pulse" />
      </div>

      <div className={`mt-4 grid grid-cols-3 gap-3 ${tall ? 'min-h-[160px]' : 'min-h-[96px]'}`}>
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
  )
}

export default function AdminLoading() {
  return (
    <div className="h-screen w-full overflow-hidden bg-slate-950 text-white">
      <style>{`
        :root { --admin-sidebar-w: 256px; }
      `}</style>

      {/* Sidebar skeleton (stessa footprint della vera sidebar) */}
      <aside
        className="admin-shell-sidebar fixed left-0 top-0 h-screen border-r border-white/10 bg-black/40"
        style={{ width: 'var(--admin-sidebar-w)' }}
      >
        <div className="flex h-full flex-col px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/10 animate-pulse" />
            <div className="space-y-2">
              <div className="h-3 w-28 rounded-lg bg-white/10 animate-pulse" />
              <div className="h-3 w-16 rounded-lg bg-white/5 animate-pulse" />
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
          </div>

          <div className="mt-6 space-y-2">
            <div className="h-3 w-20 rounded-lg bg-white/10 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
          </div>

          <div className="mt-auto space-y-2">
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-8 rounded-xl bg-white/5 animate-pulse" />
          </div>
        </div>
      </aside>

      {/* Main skeleton */}
      <main
        className="admin-shell-main h-screen overflow-y-auto px-6 py-10 transition-[padding-left] duration-300"
        style={{ paddingLeft: 'var(--admin-sidebar-w)' }}
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
                <span className="h-1.5 w-10 rounded-full bg-white/15 animate-pulse" />
                <span className="h-1.5 w-24 rounded-full bg-white/10 animate-pulse" />
              </div>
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

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <Card tall />
              <Card />
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-4 w-32 rounded-lg bg-white/10 animate-pulse" />
                  <div className="h-8 w-20 rounded-xl bg-white/10 animate-pulse" />
                </div>
                <div className="mt-4 space-y-2">
                  <Row />
                  <Row />
                  <Row />
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="h-4 w-40 rounded-lg bg-white/10 animate-pulse" />
                <div className="mt-4 space-y-2">
                  <Row />
                  <Row />
                  <Row />
                  <Row />
                </div>
              </div>
            </div>
          </div>

          <div className="text-xs text-white/50">
            Caricamento pannello admin… (shell stabile, niente layout shift)
          </div>
        </div>
      </main>
    </div>
  )
}
