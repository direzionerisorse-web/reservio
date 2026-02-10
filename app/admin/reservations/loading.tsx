// app/admin/reservations/loading.tsx

export const dynamic = "force-static";

function Styles() {
  return (
    <style>{`
      .wp-skel{position:relative;overflow:hidden;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
      .wp-skel::after{content:"";position:absolute;inset:-40% -60%;transform:translateX(-35%);
        background:linear-gradient(90deg,transparent 0%,rgba(255,255,255,.07) 30%,rgba(255,255,255,.14) 50%,rgba(255,255,255,.07) 70%,transparent 100%);
        animation:wp-shimmer 1.35s linear infinite}
      @keyframes wp-shimmer{0%{transform:translateX(-35%)}100%{transform:translateX(35%)}}
      @media (prefers-reduced-motion: reduce){.wp-skel::after{animation:none!important}}
    `}</style>
  );
}

function S({ className }: { className: string }) {
  return <div className={`wp-skel ${className}`} />;
}

export default function LoadingReservations() {
  return (
    <div className="min-h-[70vh] w-full bg-black text-white">
      <Styles />
      <div className="mx-auto max-w-6xl px-6 py-10 space-y-5">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div className="space-y-2">
            <S className="h-8 w-64 rounded-2xl border-0 bg-white/10" />
            <S className="h-4 w-[26rem] max-w-full rounded-xl border-0 bg-white/10" />
          </div>
          <div className="flex gap-2">
            <S className="h-10 w-32 rounded-xl border-0 bg-white/10" />
            <S className="h-10 w-28 rounded-xl border-0 bg-white/10" />
          </div>
        </div>

        {/* Filters bar */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <S className="h-10 rounded-xl border-0 bg-white/10" />
            <S className="h-10 rounded-xl border-0 bg-white/10" />
            <S className="h-10 rounded-xl border-0 bg-white/10" />
            <S className="h-10 rounded-xl border-0 bg-white/10" />
          </div>
        </div>

        {/* List */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between gap-3">
            <S className="h-4 w-44 rounded-lg border-0 bg-white/10" />
            <S className="h-8 w-24 rounded-xl border-0 bg-white/10" />
          </div>

          <div className="mt-4 space-y-2">
            <S className="h-12 rounded-xl border-0 bg-white/10" />
            <S className="h-12 rounded-xl border-0 bg-white/10" />
            <S className="h-12 rounded-xl border-0 bg-white/10" />
            <S className="h-12 rounded-xl border-0 bg-white/10" />
            <S className="h-12 rounded-xl border-0 bg-white/10" />
            <S className="h-12 rounded-xl border-0 bg-white/10" />
          </div>
        </div>

        <div className="text-xs text-white/50">Caricamento Prenotazioni…</div>
      </div>
    </div>
  );
}
